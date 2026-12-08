from django.db import migrations, models


def update_default_model(apps, schema_editor):
    AISettings = apps.get_model('ai_assistant', 'AISettings')
    AISettings.objects.using(schema_editor.connection.alias).filter(
        model_name='gemini-1.5-flash'
    ).update(model_name='gemini-3.8-flash')


class Migration(migrations.Migration):
    dependencies = [
        ('ai_assistant', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(update_default_model, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='aisettings',
            name='model_name',
            field=models.CharField(default='gemini-3.8-flash', max_length=100),
        ),
    ]
