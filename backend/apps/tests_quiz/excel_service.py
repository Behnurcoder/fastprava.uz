import io
import uuid
import openpyxl
import requests
from django.core.files.base import ContentFile
from django.db import transaction
from openpyxl.comments import Comment
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from PIL import Image as PILImage
from .models import Question, AnswerOption, TestCategory, Test
from apps.accounts.models import DrivingCategory
from fastprava_core.mongo import is_object_id

MAX_IMAGE_BYTES = 5 * 1024 * 1024


def _image_bytes_info(data):
    """Return (bytes, extension) when *data* is a supported image, else (None, None)."""
    if not data or len(data) > MAX_IMAGE_BYTES:
        return None, None
    try:
        with PILImage.open(io.BytesIO(data)) as image:
            image.verify()
            ext = (image.format or 'PNG').lower()
            if ext == 'jpg':
                ext = 'jpeg'
            if ext not in ('png', 'jpeg', 'gif', 'webp', 'bmp'):
                return None, None
        return data, ext
    except Exception:
        return None, None


def _embedded_images_by_row(worksheet, image_column_index):
    """Map Excel row numbers to images anchored in the ``image`` column."""
    result = {}
    for image in getattr(worksheet, '_images', []):
        anchor = getattr(image, 'anchor', None)
        origin = getattr(anchor, '_from', None)
        if origin is None:
            continue
        # openpyxl uses 0-based col and row indexes for the anchor.
        if image_column_index is not None and origin.col != image_column_index:
            continue
        try:
            result[origin.row + 1] = image
        except Exception:
            continue
    return result


def _resolve_question_image(embedded, cell_value):
    """Get image bytes from an embedded Excel image or an https:// URL."""
    if embedded is not None:
        try:
            return _image_bytes_info(embedded._data())
        except Exception:
            return None, None

    url = str(cell_value or '').strip()
    if url.startswith(('http://', 'https://')):
        try:
            response = requests.get(
                url, timeout=10,
                headers={'User-Agent': 'FastPrava Excel Import'},
                stream=True,
            )
            content_type = response.headers.get('Content-Type', '').lower()
            if not response.ok or not content_type.startswith('image/'):
                return None, None
            return _image_bytes_info(response.content[:MAX_IMAGE_BYTES + 1])
        except Exception:
            return None, None
    return None, None


def _preview_items(items):
    """Strip binary image data before sending the preview as JSON."""
    result = []
    for item in items:
        copy = {k: v for k, v in item.items() if k not in ('image_data', 'image_ext')}
        copy['has_image'] = bool(item.get('image_data'))
        result.append(copy)
    return result


def generate_test_questions_template():
    """Generates a styled XLSX template for questions import"""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Savollar Shablon"

    headers = [
        "question", "option_a", "option_b", "option_c", "option_d",
        "correct_answer", "explanation", "category", "image", "time_limit"
    ]
    
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    thin_border = Border(
        left=Side(style='thin', color='CCCCCC'),
        right=Side(style='thin', color='CCCCCC'),
        top=Side(style='thin', color='CCCCCC'),
        bottom=Side(style='thin', color='CCCCCC')
    )

    ws.append(headers)
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    ws.cell(row=1, column=9).comment = Comment(
        "Rasm qo'yish usullari:\n"
        "1) Excel ichida shu ustunga rasm joylang (Insert → Image).\n"
        "2) Yoki shu ustunga rasmning https:// havolasini yozing.\n"
        "Rasm bo'lmasa savol rasmsiz saqlanadi.",
        "FastPrava",
    )

    sample_rows = [
        [
            "Qaysi yo‘l belgisi 'Asosiy yo‘l'ni bildiradi?",
            "2.1 romb shaklidagi sariq belgi",
            "2.4 teskari uchburchak belgi",
            "3.1 qizil doira ichida oq chiziq",
            "1.1 temir yo‘l kesishmasi",
            "A",
            "2.1 belgisi tartibga solinmagan chorrahalardan imtiyozli o‘tish huquqini beradi.",
            "Yo‘l belgilari",
            "",
            "60"
        ],
        [
            "Aholi punktlarida yengil avtomobillarning eng yuqori tezligi qancha?",
            "70 km/soat",
            "60 km/soat",
            "50 km/soat",
            "80 km/soat",
            "B",
            "O‘zbekiston Respublikasi YHQ bo‘yicha aholi punktlarida ruxsat etilgan tezlik 60 km/soat.",
            "Tezlik me'yorlari",
            "",
            "45"
        ]
    ]

    for row_data in sample_rows:
        ws.append(row_data)

    # Set column widths
    col_widths = {
        'A': 45, 'B': 30, 'C': 30, 'D': 30, 'E': 30,
        'F': 15, 'G': 45, 'H': 25, 'I': 15, 'J': 15
    }
    for col, width in col_widths.items():
        ws.column_dimensions[col].width = width

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


def generate_tests_template():
    """Generate the XLSX template used to create tests in bulk."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Testlar Shablon"
    headers = [
        "title_uz", "test_type", "driving_category", "question_count",
        "duration_minutes", "passing_score_percent", "tariff_restriction", "category_id"
    ]
    header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    ws.append(headers)
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    ws.append(["B toifasi 3-shablon test", "TEMPLATE", "B", 20, 30, 70, "ALL", ""])
    ws.append(["B toifasi aralash test", "MIXED", "B", 20, 20, 70, "ALL", ""])
    for column, width in {
        'A': 42, 'B': 16, 'C': 18, 'D': 16, 'E': 18, 'F': 24, 'G': 22, 'H': 14
    }.items():
        ws.column_dimensions[column].width = width

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer


def parse_and_validate_tests_excel(file_obj, user, dry_run=True):
    """Validate and optionally create tests from the tests XLSX template."""
    wb = openpyxl.load_workbook(file_obj, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return {'success': False, 'errors': ["Excel fayli bo'sh."]}

    headers = [str(value).strip().lower() if value is not None else '' for value in rows[0]]

    def column(*names):
        for name in names:
            if name in headers:
                return headers.index(name)
        return None

    title_idx = column('title_uz', 'title', 'name')
    type_idx = column('test_type', 'type')
    driving_idx = column('driving_category', 'license_category', 'category')
    count_idx = column('question_count', 'questions_count')
    duration_idx = column('duration_minutes', 'duration')
    passing_idx = column('passing_score_percent', 'passing_score')
    tariff_idx = column('tariff_restriction', 'tariff')
    category_idx = column('category_id')

    if title_idx is None:
        return {'success': False, 'errors': ["Kutilgan ustun topilmadi: 'title_uz'."]}

    errors = []
    valid_items = []
    for row_num, row in enumerate(rows[1:], start=2):
        if not any(row):
            continue

        def value_at(index, default=''):
            return row[index] if index is not None and index < len(row) and row[index] is not None else default

        title = str(value_at(title_idx)).strip()
        test_type = str(value_at(type_idx, 'MIXED')).strip().upper()
        driving_category = str(value_at(driving_idx, 'B')).strip().upper()
        tariff = str(value_at(tariff_idx, 'ALL')).strip().upper()
        row_errors = []

        try:
            question_count = int(float(value_at(count_idx, 20)))
        except (TypeError, ValueError):
            question_count = 0
            row_errors.append("question_count son bo'lishi kerak.")
        try:
            duration_minutes = int(float(value_at(duration_idx, 20)))
        except (TypeError, ValueError):
            duration_minutes = 0
            row_errors.append("duration_minutes son bo'lishi kerak.")
        try:
            passing_score_percent = int(float(value_at(passing_idx, 70)))
        except (TypeError, ValueError):
            passing_score_percent = 0
            row_errors.append("passing_score_percent son bo'lishi kerak.")

        category_id_raw = value_at(category_idx, '')
        category_id = None
        if str(category_id_raw).strip():
            category_id = str(category_id_raw).strip()
            if not is_object_id(category_id):
                row_errors.append("category_id noto'g'ri (24 belgili ID bo'lishi kerak).")
                category_id = None
            elif not TestCategory.objects.filter(id=category_id).exists():
                row_errors.append(f"category_id topilmadi: {category_id}.")

        if not title:
            row_errors.append("title_uz bo'sh bo'lmasligi kerak.")
        if test_type not in ('TEMPLATE', 'MIXED'):
            row_errors.append("test_type faqat TEMPLATE yoki MIXED bo'lishi mumkin.")
        if driving_category not in ('A', 'B', 'C', 'D', 'BE', 'CE', 'DE', 'ALL'):
            row_errors.append("driving_category noto'g'ri.")
        if question_count < 1:
            row_errors.append("question_count 1 dan katta bo'lishi kerak.")
        if duration_minutes < 1:
            row_errors.append("duration_minutes 1 dan katta bo'lishi kerak.")
        if not 0 <= passing_score_percent <= 100:
            row_errors.append("passing_score_percent 0-100 oralig'ida bo'lishi kerak.")
        if tariff not in ('ALL', 'FREE', 'COMFORT', 'COMFORT_PLUS'):
            row_errors.append("tariff_restriction noto'g'ri.")

        if row_errors:
            errors.append(f"Qator {row_num}: " + '; '.join(row_errors))
        else:
            valid_items.append({
                'row_num': row_num,
                'title_uz': title,
                'test_type': test_type,
                'driving_category': driving_category,
                'question_count': question_count,
                'duration_minutes': duration_minutes,
                'passing_score_percent': passing_score_percent,
                'tariff_restriction': tariff,
                'category_id': category_id,
            })

    if errors:
        return {'success': False, 'errors': errors, 'valid_count': len(valid_items), 'total_rows': len(rows) - 1, 'preview': valid_items[:10]}

    if not dry_run:
        with transaction.atomic():
            for item in valid_items:
                Test.objects.create(created_by=user, **{key: value for key, value in item.items() if key != 'row_num'})
        return {
            'success': True,
            'imported_count': len(valid_items),
            'message': f"{len(valid_items)} ta test muvaffaqiyatli import qilindi!"
        }

    return {
        'success': True,
        'dry_run': True,
        'valid_count': len(valid_items),
        'preview': valid_items[:10],
        'message': f"{len(valid_items)} ta test tekshirildi va importga tayyor."
    }

def parse_and_validate_questions_excel(file_obj, test_id=None, dry_run=True):
    """
    Parses and validates questions from uploaded Excel file.
    dry_run=True returns preview and errors list without saving to DB.
    dry_run=False commits to DB.
    """
    wb = openpyxl.load_workbook(file_obj, data_only=True)
    ws = wb.active

    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return {'success': False, 'errors': ["Excel fayli bo'sh."]}

    headers = [str(h).strip().lower() if h is not None else "" for h in rows[0]]
    expected = ["question", "option_a", "option_b", "option_c", "option_d", "correct_answer"]
    for exp in expected:
        if exp not in headers:
            return {
                'success': False,
                'errors': [f"Kutilgan ustun topilmadi: '{exp}'. Iltimos, rasmiy shablondan foydalaning."]
            }

    q_idx = headers.index("question")
    a_idx = headers.index("option_a")
    b_idx = headers.index("option_b")
    c_idx = headers.index("option_c")
    d_idx = headers.index("option_d")
    corr_idx = headers.index("correct_answer")
    exp_idx = headers.index("explanation") if "explanation" in headers else None
    cat_idx = headers.index("category") if "category" in headers else None
    time_idx = headers.index("time_limit") if "time_limit" in headers else None
    img_idx = headers.index("image") if "image" in headers else None
    embedded_images = _embedded_images_by_row(ws, img_idx)

    errors = []
    valid_items = []
    seen_in_file = set()

    default_category, _ = TestCategory.objects.get_or_create(
        name_uz="Umumiy YHQ",
        defaults={'description': "Import qilingan savollar kategoriyasi"}
    )

    test_instance = None
    if test_id:
        test_instance = Test.objects.filter(id=test_id).first() if is_object_id(test_id) else None

    for row_num, row in enumerate(rows[1:], start=2):
        if not any(row):
            continue  # skip completely blank row

        q_text = str(row[q_idx]).strip() if row[q_idx] is not None else ""
        opt_a = str(row[a_idx]).strip() if row[a_idx] is not None else ""
        opt_b = str(row[b_idx]).strip() if row[b_idx] is not None else ""
        opt_c = str(row[c_idx]).strip() if row[c_idx] is not None else ""
        opt_d = str(row[d_idx]).strip() if row[d_idx] is not None else ""
        corr = str(row[corr_idx]).strip().upper() if row[corr_idx] is not None else ""

        explanation = str(row[exp_idx]).strip() if exp_idx is not None and row[exp_idx] is not None else ""
        cat_name = str(row[cat_idx]).strip() if cat_idx is not None and row[cat_idx] is not None else ""
        time_limit = 60
        if time_idx is not None and row[time_idx] is not None:
            try:
                time_limit = int(float(str(row[time_idx])))
            except ValueError:
                time_limit = 60

        image_cell = row[img_idx] if img_idx is not None and img_idx < len(row) else None
        image_data, image_ext = _resolve_question_image(
            embedded_images.get(row_num), image_cell
        )

        row_errors = []
        if not q_text:
            row_errors.append("Savol matni bo'sh bo'lmasligi kerak.")
        if not opt_a or not opt_b:
            row_errors.append("A va B javob variantlari kiritilishi majburiy.")
        if corr not in ['A', 'B', 'C', 'D']:
            row_errors.append(f"To'g'ri javob qiymati faqat A, B, C yoki D bo'lishi kerak. Kiritildi: '{corr}'")
        
        # Check if selected correct answer exists
        if corr == 'C' and not opt_c:
            row_errors.append("To'g'ri javob 'C' deb belgilangan, ammo Option C bo'sh.")
        if corr == 'D' and not opt_d:
            row_errors.append("To'g'ri javob 'D' deb belgilangan, ammo Option D bo'sh.")

        # Check duplicate
        if q_text in seen_in_file:
            row_errors.append(f"Bu savol fayl ichida takrorlangan.")
        else:
            seen_in_file.add(q_text)

        if Question.objects.filter(text_uz=q_text).exists():
            row_errors.append("Bu savol bazada allaqachon mavjud (takroriy savol).")

        if row_errors:
            errors.append(f"Qator {row_num}: " + "; ".join(row_errors))
        else:
            valid_items.append({
                'row_num': row_num,
                'question': q_text,
                'option_a': opt_a,
                'option_b': opt_b,
                'option_c': opt_c,
                'option_d': opt_d,
                'correct_answer': corr,
                'explanation': explanation,
                'category_name': cat_name or default_category.name_uz,
                'time_limit': time_limit,
                'image_data': image_data,
                'image_ext': image_ext,
            })

    if errors:
        return {
            'success': False,
            'errors': errors,
            'valid_count': len(valid_items),
            'total_rows': len(rows) - 1,
            'preview': _preview_items(valid_items[:5])
        }

    if not dry_run:
        created_count = 0
        for item in valid_items:
            category_obj = default_category
            if item['category_name']:
                category_obj, _ = TestCategory.objects.get_or_create(
                    name_uz=item['category_name'],
                    defaults={'description': f"{item['category_name']} bo'yicha testlar"}
                )

            q_obj = Question.objects.create(
                test=test_instance,
                category=category_obj,
                text_uz=item['question'],
                explanation_uz=item['explanation'],
                time_limit_seconds=item['time_limit'],
                driving_category=test_instance.driving_category if test_instance else DrivingCategory.B,
                is_active=True,
            )

            if item.get('image_data'):
                filename = f"excel_{uuid.uuid4().hex}.{item['image_ext']}"
                q_obj.image.save(filename, ContentFile(item['image_data']), save=True)

            options = [
                ('A', item['option_a']),
                ('B', item['option_b']),
                ('C', item['option_c']),
                ('D', item['option_d']),
            ]

            for key, opt_text in options:
                if opt_text:
                    AnswerOption.objects.create(
                        question=q_obj,
                        text_uz=opt_text,
                        is_correct=(key == item['correct_answer']),
                        order=ord(key) - ord('A')
                    )
            created_count += 1

        return {
            'success': True,
            'imported_count': created_count,
            'message': f"{created_count} ta savol muvaffaqiyatli import qilindi!"
        }

    return {
        'success': True,
        'dry_run': True,
        'valid_count': len(valid_items),
        'preview': _preview_items(valid_items[:10]),
        'message': f"{len(valid_items)} ta savol tekshirildi va qabul qilishga tayyor."
    }
