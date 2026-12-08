from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import User


class Command(BaseCommand):
    help = "Set a user's password non-interactively (useful on hosting without a shell UI)."

    def add_arguments(self, parser):
        parser.add_argument('username', help='Foydalanuvchi logini')
        parser.add_argument('password', help='Yangi parol (kamida 6 belgi)')

    def handle(self, *args, **options):
        username = options['username'].strip()
        password = options['password']

        if len(password) < 6:
            raise CommandError('Parol kamida 6 ta belgidan iborat bo\'lishi kerak.')

        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            raise CommandError(f"Foydalanuvchi topilmadi: {username}")

        user.set_password(password)
        user.is_active = True
        user.save(update_fields=['password', 'is_active'])

        self.stdout.write(self.style.SUCCESS(f"{username} uchun parol yangilandi."))
