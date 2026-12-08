import io
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from .models import PracticalVideo
from apps.accounts.models import DrivingCategory

def generate_practical_videos_template():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Amaliy Videolar"

    headers = ["title", "description", "category", "video_url", "duration", "thumbnail_url", "license_category"]
    
    header_fill = PatternFill(start_color="0D9488", end_color="0D9488", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")

    ws.append(headers)
    for col_num in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_num)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")

    sample_rows = [
        [
            "Estakadaga chiqish va to'xtab harakatlanish",
            "Avtomobilni estakadada qo'l tormozi yordamida orqaga sirpanmasdan boshqarish usuli",
            "Avtodrom mashqlari",
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "12",
            "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d",
            "B"
        ],
        [
            "Parallel parkovka (Yon tomondan joylashish)",
            "Ikki avtomobil oralig'iga orqa bilan kirishning professional sxemasi",
            "Avtodrom mashqlari",
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "15",
            "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2",
            "B"
        ]
    ]

    for row in sample_rows:
        ws.append(row)

    col_widths = {'A': 40, 'B': 50, 'C': 25, 'D': 40, 'E': 15, 'F': 40, 'G': 20}
    for col, width in col_widths.items():
        ws.column_dimensions[col].width = width

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return buffer

def parse_and_validate_practical_videos_excel(file_obj, dry_run=True):
    wb = openpyxl.load_workbook(file_obj, data_only=True)
    ws = wb.active

    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return {'success': False, 'errors': ["Excel fayl bo'sh."]}

    headers = [str(h).strip().lower() if h is not None else "" for h in rows[0]]
    expected = ["title", "category", "video_url"]
    for exp in expected:
        if exp not in headers:
            return {'success': False, 'errors': [f"Kutilgan ustun topilmadi: '{exp}'"]}

    t_idx = headers.index("title")
    desc_idx = headers.index("description") if "description" in headers else None
    cat_idx = headers.index("category")
    vurl_idx = headers.index("video_url")
    dur_idx = headers.index("duration") if "duration" in headers else None
    thumb_idx = headers.index("thumbnail_url") if "thumbnail_url" in headers else None
    lic_idx = headers.index("license_category") if "license_category" in headers else None

    errors = []
    valid_items = []

    for row_num, row in enumerate(rows[1:], start=2):
        if not any(row):
            continue

        title = str(row[t_idx]).strip() if row[t_idx] is not None else ""
        desc = str(row[desc_idx]).strip() if desc_idx is not None and row[desc_idx] is not None else ""
        cat = str(row[cat_idx]).strip() if row[cat_idx] is not None else "Avtodrom"
        video_url = str(row[vurl_idx]).strip() if row[vurl_idx] is not None else ""
        thumb_url = str(row[thumb_idx]).strip() if thumb_idx is not None and row[thumb_idx] is not None else ""
        lic_cat = str(row[lic_idx]).strip().upper() if lic_idx is not None and row[lic_idx] is not None else "B"

        duration = 10
        if dur_idx is not None and row[dur_idx] is not None:
            try:
                duration = int(float(str(row[dur_idx])))
            except ValueError:
                duration = 10

        row_errs = []
        if not title:
            row_errs.append("Video nomi bo'sh bo'lmasligi kerak.")
        if not video_url:
            row_errs.append("Video havolasi (URL) kiritilishi majburiy.")
        if lic_cat not in ['A', 'B', 'C', 'D', 'BE', 'CE', 'DE']:
            lic_cat = 'B'

        if row_errs:
            errors.append(f"Qator {row_num}: " + "; ".join(row_errs))
        else:
            valid_items.append({
                'row_num': row_num,
                'title': title,
                'description': desc,
                'category': cat,
                'video_url': video_url,
                'duration': duration,
                'thumbnail_url': thumb_url,
                'license_category': lic_cat
            })

    if errors:
        return {'success': False, 'errors': errors, 'valid_count': len(valid_items)}

    if not dry_run:
        created = 0
        for item in valid_items:
            PracticalVideo.objects.create(
                title_uz=item['title'],
                description=item['description'],
                category=item['category'],
                video_url=item['video_url'],
                thumbnail_url=item['thumbnail_url'],
                duration_minutes=item['duration'],
                license_category=item['license_category']
            )
            created += 1

        return {'success': True, 'imported_count': created, 'message': f"{created} ta video muvaffaqiyatli import qilindi!"}

    return {
        'success': True,
        'dry_run': True,
        'valid_count': len(valid_items),
        'preview': valid_items[:5],
        'message': f"{len(valid_items)} ta video tekshirildi va qabul qilishga tayyor."
    }
