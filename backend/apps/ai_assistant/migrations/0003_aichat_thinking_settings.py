from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('ai_assistant', '0002_update_gemini_flash_model'),
    ]

    operations = [
        migrations.AddField(
            model_name='aisettings',
            name='thinking_enabled',
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name='aisettings',
            name='thinking_level',
            field=models.CharField(choices=[('low', 'Past'), ('medium', "O'rta"), ('high', 'Yuqori')], default='high', max_length=20),
        ),
    ]
