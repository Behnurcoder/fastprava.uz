import os
import sys
import django

# Setup Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fastprava_core.settings')
django.setup()

from rest_framework.test import APIClient
from apps.accounts.models import User, UserRole
from apps.tests_quiz.models import Test, Question, TestAttempt, TestAnswer
from apps.tests_quiz.excel_service import generate_test_questions_template, parse_and_validate_questions_excel
from apps.materials.excel_service import generate_practical_videos_template

def test_full_system():
    print("=" * 60)
    print("FASTPRAVA.UZ TO'LIQ TIZIM VERIFIKATSIYASI BOSHLANDI")
    print("=" * 60)

    superadmin_login = os.getenv('VERIFY_SUPERADMIN_LOGIN', '').strip()
    superadmin_password = os.getenv('VERIFY_SUPERADMIN_PASSWORD', '')
    student_login = os.getenv('VERIFY_STUDENT_LOGIN', '').strip()
    student_password = os.getenv('VERIFY_STUDENT_PASSWORD', '')
    if not (superadmin_login and superadmin_password and student_login and student_password):
        print("VERIFY_SUPERADMIN_LOGIN, VERIFY_SUPERADMIN_PASSWORD, VERIFY_STUDENT_LOGIN va")
        print("VERIFY_STUDENT_PASSWORD env o'zgaruvchilarini o'rnating (kodda parol saqlanmaydi).")
        sys.exit(1)

    client = APIClient()

    # 1. Login with superadmin
    login_res = client.post('/api/auth/login/', {
        'login': superadmin_login,
        'password': superadmin_password,
    })
    assert login_res.status_code == 200, f"Superadmin login failed: {login_res.data}"
    token = login_res.data['tokens']['access']
    print("1. [PASS] Superadmin Login muvaffaqiyatli (JWT access token olindi)")

    # 2. Login with student user
    student_res = client.post('/api/auth/login/', {
        'login': student_login,
        'password': student_password,
    })
    assert student_res.status_code == 200, f"Student login failed: {student_res.data}"
    student_token = student_res.data['tokens']['access']
    print("2. [PASS] O'quvchi hisobiga login muvaffaqiyatli")

    # 3. Test Student Dashboard API
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
    dash_res = client.get('/api/auth/dashboard/user-stats/')
    assert dash_res.status_code == 200, f"Dashboard failed: {dash_res.data}"
    print(f"3. [PASS] O'quvchi Dashboard API: {dash_res.data['total_tests']} ta test, o'zlashtirish: {dash_res.data['mastery_percentage']}%")

    # 4. Start Exam
    test_obj = Test.objects.filter(is_active=True).first()
    assert test_obj is not None, "Test obyekti topilmadi"
    start_res = client.post(f'/api/tests/exam/{test_obj.id}/start/')
    assert start_res.status_code == 200, f"Exam start failed: {start_res.data}"
    exam_data = start_res.data
    attempt_id = exam_data['attempt_id']
    questions = exam_data['questions']
    assert len(questions) > 0, "Savollar bo'sh"

    # CRITICAL CHECK: ensure is_correct is NOT leaked in options
    for q in questions:
        for opt in q['options']:
            assert 'is_correct' not in opt, "XAVFSIZLIK XATOSI: is_correct javob varianti oshkor bo'lgan!"
    print("4. [PASS] Imtihon sessiyasi boshlandi. is_correct maydoni maxfiy saqlangan (Server-side answer security)")

    # 5. Submit single answer
    first_q = questions[0]
    first_opt = first_q['options'][0]
    answer_res = client.post(f'/api/tests/exam/{test_obj.id}/submit_answer/', {
        'attempt_id': attempt_id,
        'question_id': first_q['id'],
        'selected_option_id': first_opt['id'],
        'time_spent_seconds': 10
    })
    assert answer_res.status_code == 200, f"Answer submit failed: {answer_res.data}"
    assert 'is_correct' in answer_res.data
    assert 'correct_option_id' in answer_res.data
    assert 'explanation' in answer_res.data
    print(f"5. [PASS] Savol server tomonidan tekshirildi (is_correct={answer_res.data['is_correct']}, correct_option={answer_res.data['correct_option_id']})")

    # 6. Finish Exam
    finish_res = client.post(f'/api/tests/exam/{test_obj.id}/finish/', {
        'attempt_id': attempt_id
    })
    assert finish_res.status_code == 200, f"Exam finish failed: {finish_res.data}"
    print(f"6. [PASS] Imtihon yakunlandi: Ball={finish_res.data['score_percentage']}%, O'tdi={finish_res.data['passed']}")

    # 7. Excel Template Generators
    questions_buf = generate_test_questions_template()
    assert len(questions_buf.getvalue()) > 1000, "Excel template generator failed"
    practical_buf = generate_practical_videos_template()
    assert len(practical_buf.getvalue()) > 1000, "Practical videos template failed"
    print("7. [PASS] Excel XLSX savollar va videolar shabloni generatori muvaffaqiyatli ishlayapti")

    # 8. Excel Import Validation (Dry Run)
    validation_res = parse_and_validate_questions_excel(questions_buf, dry_run=True)
    assert validation_res['success'] is True, f"Validation failed: {validation_res}"
    print(f"8. [PASS] Excel import tekshiruvi (Dry Run Preview): {validation_res['valid_count']} ta to'g'ri qator aniqlandi")

    # 9. Superadmin Real System Monitoring & Audit Log
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    mon_res = client.get('/api/system/monitoring/')
    assert mon_res.status_code == 200, f"Monitoring failed: {mon_res.data}"
    assert mon_res.data['database']['status'] == 'CONNECTED', "DB ulanmagan"
    print(f"9. [PASS] Real System Monitoring: DB={mon_res.data['database']['status']} (Ping: {mon_res.data['database']['ping_ms']}ms), Latency={mon_res.data['performance_24h']['avg_latency_ms']}ms")

    # 10. AI Assistant Conversation & Response
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
    ai_conv_res = client.post('/api/ai/conversations/', {'title': 'Tezlik bo\'yicha savol'})
    assert ai_conv_res.status_code == 201, f"AI conversation failed: {ai_conv_res.data}"
    conv_id = ai_conv_res.data['id']

    ai_msg_res = client.post(f'/api/ai/conversations/{conv_id}/send_message/', {
        'message': 'Aholi punktlarida ruxsat etilgan tezlik me\'yori qancha?'
    })
    assert ai_msg_res.status_code == 200, f"AI message failed: {ai_msg_res.data}"
    assert "60" in ai_msg_res.data['assistant_message']['content'], "AI javobi noto'g'ri"
    print(f"10. [PASS] AI Murabbiy YHQ maslahati muvaffaqiyatli shakllantirildi: {ai_msg_res.data['assistant_message']['content'][:60]}...")

    # 11. Support Ticket Flow
    ticket_res = client.post('/api/support/tickets/', {
        'subject': 'Guvohnoma olish tartibi',
        'message': 'B toifasi bo\'yicha amaliy imtihon qayerda bo\'ladi?',
        'priority': 'MEDIUM'
    })
    assert ticket_res.status_code == 201, f"Support ticket failed: {ticket_res.data}"
    ticket_id = ticket_res.data['id']

    # Admin replies to ticket
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    reply_res = client.post(f'/api/support/tickets/{ticket_id}/reply/', {
        'message': 'Salom! Amaliy imtihon viloyat YHXX ro\'yxatdan o\'tish va imtihon olish bo\'limi avtodromida o\'tkaziladi.'
    })
    assert reply_res.status_code == 201, f"Ticket reply failed: {reply_res.data}"
    print("11. [PASS] Support murojaat yuborish va admin javob berish oqimi muvaffaqiyatli")

    # 12. Subscription Instant Upgrade Flow
    client.credentials(HTTP_AUTHORIZATION=f'Bearer {student_token}')
    comfort_plus_plan = Test.objects.first()
    sub_res = client.post('/api/subscriptions/my-subscriptions/subscribe/', {
        'plan_id': 3,  # COMFORT_PLUS
        'payment_method': 'CLICK'
    })
    assert sub_res.status_code == 200, f"Subscription failed: {sub_res.data}"
    print("12. [PASS] Tarifni COMFORT+ ga oshirish va to'lov tranzaksiyasi muvaffaqiyatli")

    print("=" * 60)
    print("BARCHA 12 TA ASOSIY MODUL VA XAVFSIZLIK TESTLARI 100% MUVAFFAQITYATLI O'TDI!")
    print("=" * 60)

if __name__ == '__main__':
    test_full_system()
