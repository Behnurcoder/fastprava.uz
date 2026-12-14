import React, { useEffect, useState } from 'react';
import { toast } from '../components/Toast';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { PasswordInput } from '../components/PasswordInput';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { SuperadminFeatureControls } from '../components/SuperadminFeatureControls';
import { SuperadminSupportInbox } from '../components/SuperadminSupportInbox';
import { SuperadminKnowledgeBase } from '../components/SuperadminKnowledgeBase';
import { SuperadminTariffsManager } from '../components/SuperadminTariffsManager';
import { SuperadminTelegramBot } from '../components/SuperadminTelegramBot';
import {
  Shield, Server, Activity, Users, Settings, FileText, Plus,
  Search, CheckCircle2, XCircle, AlertTriangle, RefreshCw,
  Key, Database, Clock, Pencil, Trash2, MessageSquare, Brain, CreditCard, Bot, Crown
} from 'lucide-react';

export const SuperadminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { setSiteSettingsData } = useSiteSettings();
  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;
  const [activeTab, setActiveTab] = useState<'monitoring' | 'admins' | 'users' | 'settings' | 'support' | 'knowledge' | 'tariffs' | 'telegram' | 'audit'>('monitoring');

  // Stats & Monitoring state
  const [superStats, setSuperStats] = useState<any>(null);
  const [monitoringData, setMonitoringData] = useState<any>(null);
  const [refreshingMonitoring, setRefreshingMonitoring] = useState(false);
  const [monitoringError, setMonitoringError] = useState<string | null>(null);

  // Admin Management state
  const [adminsList, setAdminsList] = useState<any[]>([]);
  const [showCreateAdminModal, setShowCreateAdminModal] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<any | null>(null);
  const [adminEditForm, setAdminEditForm] = useState({
    password: '',
    permissions: {
      can_view_users: false,
      can_edit_users: false,
      can_manage_tests: false,
      can_delete_tests: false,
      can_manage_lessons: false,
      can_manage_videos: false,
      can_manage_road_signs: false,
      can_view_attendance: false,
      can_reply_support: false,
      can_view_reports: false,
      can_manage_tariffs: false,
    }
  });
  const [adminForm, setAdminForm] = useState({
    username: '',
    first_name: '',
    last_name: '',
    phone_number: '',
    email: '',
    password: '',
    permissions: {
      can_view_users: true,
      can_edit_users: false,
      can_manage_tests: true,
      can_delete_tests: false,
      can_manage_lessons: true,
      can_manage_videos: true,
      can_manage_road_signs: true,
      can_view_attendance: true,
      can_reply_support: false,
      can_view_reports: true,
    }
  });

  // User Management state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserForAction, setSelectedUserForAction] = useState<any | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Site Settings state
  const [siteSettings, setSiteSettings] = useState<any>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Audit Logs state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Legacy road sign restore state
  const [legacyDbPath, setLegacyDbPath] = useState('');
  const [legacySignsBusy, setLegacySignsBusy] = useState(false);
  const [legacySignsResult, setLegacySignsResult] = useState<any>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(loadMonitoring, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const loadAllData = () => {
    apiClient.get('/auth/dashboard/superadmin-stats/').then(res => setSuperStats(res.data)).catch(() => {});
    loadMonitoring();
    loadAdmins();
    loadUsers();
    loadSiteSettings();
    loadAuditLogs();
  };

  const loadMonitoring = () => {
    setRefreshingMonitoring(true);
    setMonitoringError(null);
    apiClient.get('/system/monitoring/')
      .then(res => setMonitoringData(res.data))
      .catch(() => setMonitoringError(tx('Monitoring maʼlumotlarini yuklab bo‘lmadi.', 'Не удалось загрузить данные мониторинга.', 'Could not load monitoring data.')))
      .finally(() => setRefreshingMonitoring(false));
  };

  const loadAdmins = () => {
    apiClient.get('/auth/admins/').then(res => setAdminsList(res.data.results || res.data || [])).catch(() => {});
  };

  const loadUsers = () => {
    apiClient.get('/auth/users/').then(res => setUsersList(res.data.results || res.data || [])).catch(() => {});
  };

  const loadSiteSettings = () => {
    apiClient.get('/system/site-settings/').then(res => setSiteSettings(res.data)).catch(() => {});
  };

  const restoreLegacySigns = async (dryRun: boolean) => {
    setLegacySignsBusy(true);
    setLegacySignsResult(null);
    try {
      const response = await apiClient.post('/materials/import-legacy-signs/', {
        dry_run: dryRun,
        paths: legacyDbPath.trim() ? [legacyDbPath.trim()] : null,
      });
      setLegacySignsResult(response.data);
      alert(JSON.stringify(response.data, null, 2));
    } catch (err: any) {
      const data = err.response?.data;
      alert(data?.error || data?.detail || tx('Eski belgilarni qaytarishda xatolik.', 'Ошибка восстановления знаков.', 'Could not restore old signs.'));
    } finally {
      setLegacySignsBusy(false);
    }
  };

  const loadAuditLogs = () => {
    apiClient.get('/auth/audit-logs/').then(res => setAuditLogs(res.data.results || res.data || [])).catch(() => {});
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/auth/admins/', adminForm);
      setShowCreateAdminModal(false);
      setAdminForm({
        username: '', first_name: '', last_name: '', phone_number: '', email: '', password: '',
        permissions: {
          can_view_users: true, can_edit_users: false, can_manage_tests: true, can_delete_tests: false,
          can_manage_lessons: true, can_manage_videos: true, can_manage_road_signs: true,
          can_view_attendance: true, can_reply_support: false, can_view_reports: true,
        }
      });
      loadAdmins();
      loadAuditLogs();
      toast(tx('Yangi Admin muvaffaqiyatli yaratildi va ruxsatlar biriktirildi!', 'Новый администратор создан, права назначены!', 'New admin created and permissions assigned!'));
    } catch (err: any) {
      const data = err.response?.data;
      toast(
        data?.error ||
        data?.detail ||
        (err.response?.status === 401
          ? tx('Sessiya tugagan. Qayta kiring va qaytadan urinib ko‘ring.', 'Сессия истекла. Войдите снова.', 'Session expired. Please sign in again.')
          : tx('Admin yaratishda xatolik yuz berdi.', 'Ошибка создания администратора.', 'Could not create the admin.')), 'error');
    }
  };

  const handleToggleAdminStatus = async (adminId: number, currentActive: boolean) => {
    try {
      await apiClient.put(`/auth/admins/${adminId}/`, { is_active: !currentActive });
      loadAdmins();
      loadAuditLogs();
    } catch {
      toast(tx("Admin holatini o'zgartirishda xatolik.", 'Ошибка изменения статуса администратора.', 'Could not change admin status.'));
    }
  };

  const openAdminEditor = (admin: any) => {
    const emptyPermissions = Object.fromEntries(
      Object.keys(adminEditForm.permissions).map((key) => [key, false])
    ) as typeof adminEditForm.permissions;
    const currentPermissions = admin.admin_permissions || {};
    const mergedPermissions = Object.fromEntries(
      Object.keys(emptyPermissions).map((key) => [key, Boolean(currentPermissions[key])])
    ) as typeof adminEditForm.permissions;

    setEditingAdmin(admin);
    setAdminEditForm({
      password: '',
      permissions: mergedPermissions,
    });
  };

  const handleUpdateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;

    const password = adminEditForm.password.trim();
    if (password && password.length < 6) {
      toast(tx('Yangi parol kamida 6 belgidan iborat bo‘lishi kerak.', 'Новый пароль должен содержать минимум 6 символов.', 'The new password must contain at least 6 characters.'));
      return;
    }

    try {
      await apiClient.patch(`/auth/admins/${editingAdmin.id}/`, {
        ...(password ? { password } : {}),
        permissions: adminEditForm.permissions,
      });
      setEditingAdmin(null);
      setAdminEditForm({ password: '', permissions: { ...adminEditForm.permissions, ...Object.fromEntries(Object.keys(adminEditForm.permissions).map((key) => [key, false])) } as typeof adminEditForm.permissions });
      loadAdmins();
      loadAuditLogs();
      toast(tx('Admin ma’lumotlari muvaffaqiyatli yangilandi.', 'Данные администратора успешно обновлены.', 'Admin details updated successfully.'));
    } catch (err: any) {
      toast(err.response?.data?.error || tx('Admin ma’lumotlarini yangilashda xatolik.', 'Ошибка обновления данных администратора.', 'Could not update admin details.'), 'error');
    }
  };

  const handleDeleteAdmin = async (admin: any) => {
    const confirmed = window.confirm(tx(
      `${admin.username} adminini butunlay o‘chirishni tasdiqlaysizmi? Bu amalni qaytarib bo‘lmaydi.`,
      `Вы действительно хотите полностью удалить администратора ${admin.username}? Это действие нельзя отменить.`,
      `Delete admin ${admin.username} permanently? This action cannot be undone.`
    ));
    if (!confirmed) return;

    try {
      await apiClient.delete(`/auth/admins/${admin.id}/`);
      loadAdmins();
      loadAuditLogs();
      toast(tx('Admin o‘chirildi.', 'Администратор удалён.', 'Admin deleted.'));
    } catch (err: any) {
      toast(err.response?.data?.error || tx('Adminni o‘chirishda xatolik.', 'Ошибка удаления администратора.', 'Could not delete the admin.'), 'error');
    }
  };

  const adminPermissionOptions = [
    { key: 'can_view_users', label: tx('Foydalanuvchilarni ko‘rish', 'Просмотр пользователей', 'View users') },
    { key: 'can_edit_users', label: tx('Foydalanuvchilarni tahrirlash', 'Редактирование пользователей', 'Edit users') },
    { key: 'can_manage_tests', label: tx("Testlarni qo'shish va tahrirlash", 'Добавление и редактирование тестов', 'Add and edit tests') },
    { key: 'can_delete_tests', label: tx('Testlarni o‘chirish', 'Удаление тестов', 'Delete tests') },
    { key: 'can_manage_lessons', label: tx("Darsliklarni qo'shish va tahrirlash", 'Добавление и редактирование уроков', 'Add and edit lessons') },
    { key: 'can_manage_videos', label: tx("Amaliy videolarni qo'shish va tahrirlash", 'Добавление и редактирование практических видео', 'Add and edit practical videos') },
    { key: 'can_manage_road_signs', label: tx("Yo‘l belgilarini qo'shish va tahrirlash", 'Добавление и редактирование дорожных знаков', 'Add and edit road signs') },
    { key: 'can_view_attendance', label: tx('Davomatni ko‘rish', 'Просмотр посещаемости', 'View attendance') },
    { key: 'can_view_reports', label: tx('Hisobotlarni ko‘rish', 'Просмотр отчётов', 'View reports') },
    { key: 'can_manage_tariffs', label: tx('Tariflarni boshqarish', 'Управление тарифами', 'Manage plans') },
  ];

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSaved(false);
    setSettingsError(null);
    try {
      const payload = {
        site_name: siteSettings.site_name,
        phone_1: siteSettings.phone_1,
        phone_2: siteSettings.phone_2 || '',
        email_1: siteSettings.email_1,
        email_2: siteSettings.email_2 || '',
        telegram_link: siteSettings.telegram_link,
        instagram_link: siteSettings.instagram_link,
        description_uz: siteSettings.description_uz,
        maintenance_mode: Boolean(siteSettings.maintenance_mode),
        maintenance_message_uz: siteSettings.maintenance_message_uz || '',
        maintenance_message_ru: siteSettings.maintenance_message_ru || '',
        maintenance_message_en: siteSettings.maintenance_message_en || '',
        maintenance_color: siteSettings.maintenance_color || '#fbbf24',
      };
      const response = await apiClient.patch('/system/site-settings/', payload);
      setSiteSettings((current: any) => ({ ...current, ...response.data }));
      setSiteSettingsData(response.data);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
      loadAuditLogs();
    } catch (err: any) {
      const data = err.response?.data;
      setSettingsError(typeof data === 'string' ? data : data?.detail || Object.entries(data || {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`).join(' ') || tx("Sozlamalarni saqlashda xatolik. Qayta kirib ko'ring.", 'Ошибка сохранения настроек. Войдите снова.', 'Could not save settings. Please sign in again.'));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleMaintenance = async () => {
    if (!siteSettings || savingSettings) return;
    const next = !siteSettings.maintenance_mode;
    const previous = siteSettings;

    // Flip the switch immediately for a responsive UI, then persist it.
    setSiteSettings({ ...siteSettings, maintenance_mode: next });
    setSavingSettings(true);
    setSettingsError(null);

    try {
      const response = await apiClient.patch('/system/site-settings/', {
        maintenance_mode: next,
        maintenance_message_uz: siteSettings.maintenance_message_uz || '',
        maintenance_message_ru: siteSettings.maintenance_message_ru || '',
        maintenance_message_en: siteSettings.maintenance_message_en || '',
        maintenance_color: siteSettings.maintenance_color || '#fbbf24',
      });
      setSiteSettings((current: any) => ({ ...current, ...response.data }));
      setSiteSettingsData(response.data);
      setSettingsSaved(true);
      setTimeout(() => setSettingsSaved(false), 3000);
      loadAuditLogs();
    } catch (err: any) {
      setSiteSettings(previous);
      setSettingsError(
        err.response?.data?.detail ||
        tx("Test rejimini o'zgartirishda xatolik.", 'Ошибка изменения тестового режима.', 'Could not change test mode.'),
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUserAction = async (userId: number, action: string, data = {}) => {
    try {
      await apiClient.post(`/auth/users/${userId}/${action}/`, data);
      loadUsers();
      loadAuditLogs();
      setSelectedUserForAction(null);
      setNewPasswordInput('');
      toast(tx('Amal muvaffaqiyatli bajarildi!', 'Действие успешно выполнено!', 'Action completed successfully!'));
    } catch (err: any) {
      toast(err.response?.data?.error || tx('Amalda xatolik.', 'Ошибка выполнения действия.', 'Action failed.'), 'error');
    }
  };

  const handlePromoteToAdmin = async (target: any) => {
    const label = target.first_name || target.username;
    if (!confirm(tx(
      `"${label}" foydalanuvchisini ADMIN qilib tayinlaysizmi? U "Adminlar" bo'limiga o'tadi va standart admin huquqlarini oladi.`,
      `Назначить пользователя "${label}" администратором? Он получит стандартные права администратора.`,
      `Promote "${label}" to admin? They will get the standard admin permissions.`,
    ))) return;

    try {
      await apiClient.post(`/auth/users/${target.id}/promote_to_admin/`);
      toast(tx('Foydalanuvchi admin qilib tayinlandi!', 'Пользователь назначен администратором!', 'User promoted to admin!'));
      loadUsers();
      loadAdmins();
      loadAuditLogs();
    } catch (err: any) {
      toast(err.response?.data?.error || tx('Admin qilib tayinlashda xatolik.', 'Ошибка назначения администратора.', 'Could not promote the user.'), 'error');
    }
  };

  const handleChangeSuperadminRole = async (target: any, action: 'promote_to_superadmin' | 'demote_superadmin') => {
    const promoting = action === 'promote_to_superadmin';
    const label = target.first_name || target.username;
    if (!confirm(tx(
      promoting
        ? `"${label}" foydalanuvchisini SUPERADMIN qilib tayinlaysizmi? U sayt va botni to'liq boshqara oladi.`
        : `"${label}" superadminlikdan adminga qaytarilsinmi?`,
      promoting
        ? `Назначить "${label}" суперадминистратором?`
        : `Понизить "${label}" до администратора?`,
      promoting
        ? `Promote "${label}" to superadmin?`
        : `Demote "${label}" to admin?`,
    ))) return;

    try {
      await apiClient.post(`/auth/users/${target.id}/${action}/`);
      toast(tx(
        promoting ? 'Foydalanuvchi superadmin qilib tayinlandi!' : 'Superadmin adminga qaytarildi!',
        promoting ? 'Пользователь назначен суперадминистратором!' : 'Суперадминистратор понижен до администратора!',
        promoting ? 'User promoted to superadmin!' : 'Superadmin demoted to admin!',
      ));
      loadUsers();
      loadAdmins();
      loadAuditLogs();
    } catch (err: any) {
      const data = err.response?.data;
      toast(data?.error || data?.detail || tx('Rolni o‘zgartirishda xatolik.', 'Ошибка смены роли.', 'Could not change the role.'), 'error');
    }
  };

  const handleDeleteUser = async (target: any) => {
    const label = target.first_name || target.username;
    if (!confirm(tx(
      `Haqiqatan ham "${label}" akkauntini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi.`,
      `Вы действительно хотите удалить аккаунт "${label}"? Это действие нельзя отменить.`,
      `Do you really want to delete "${label}"? This cannot be undone.`,
    ))) return;

    try {
      await apiClient.delete(`/auth/users/${target.id}/`);
      loadUsers();
      loadAuditLogs();
    } catch (err: any) {
      toast(err.response?.data?.detail || tx("Foydalanuvchini o'chirishda xatolik.", 'Ошибка удаления пользователя.', 'Could not delete the user.'), 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Superadmin Header */}
      <div className="bg-gradient-to-r from-red-950 via-slate-900 to-red-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-2xl border border-red-900/40">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 rounded-2xl bg-red-600 text-white flex items-center justify-center font-extrabold shadow-lg">
            <Shield className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-extrabold">{tx('SUPERADMIN PANELI', 'ПАНЕЛЬ СУПЕРАДМИНИСТРАТОРА', 'SUPERADMIN PANEL')}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500/30 text-red-300 border border-red-400/30">
                {tx('MUTLAQ BOSHQARUV', 'ПОЛНЫЙ ДОСТУП', 'FULL ACCESS')}
              </span>
            </div>
            <p className="text-xs text-red-200 mt-1">
              {tx('FASTPRAVA.UZ tizim monitoringi, admin huquqlari va xavfsizlik audit jurnali', 'Мониторинг FASTPRAVA.UZ, права администраторов и журнал аудита безопасности', 'FASTPRAVA.UZ monitoring, admin permissions and security audit log')}
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowCreateAdminModal(true)}
          className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-red-600/30 flex items-center space-x-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          <span>{tx('Yangi Admin yaratish', 'Создать администратора', 'Create admin')}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 border-b border-slate-200 text-xs">
        {[
          { id: 'monitoring', label: tx('Sayt & Server Monitoringi', 'Мониторинг сайта и сервера', 'Site & server monitoring'), icon: Server },
          { id: 'admins', label: tx('Adminlar & Granular Ruxsatlar', 'Администраторы и права доступа', 'Admins & granular permissions'), icon: Key },
          { id: 'users', label: tx('Barcha Foydalanuvchilar', 'Все пользователи', 'All users'), icon: Users },
          { id: 'settings', label: tx('Sayt Sozlamalari', 'Настройки сайта', 'Site settings'), icon: Settings },
          { id: 'support', label: tx('Foydalanuvchi murojaatlari', 'Обращения пользователей', 'User messages'), icon: MessageSquare },
          { id: 'knowledge', label: tx('AI xotira (Obsidian)', 'Память ИИ (Obsidian)', 'AI memory (Obsidian)'), icon: Brain },
          { id: 'tariffs', label: tx('Tariflar', 'Тарифы', 'Plans'), icon: CreditCard },
          { id: 'telegram', label: tx('Telegram bot', 'Telegram бот', 'Telegram bot'), icon: Bot },
          { id: 'audit', label: tx('Xavfsizlik Audit Jurnali', 'Журнал аудита безопасности', 'Security audit log'), icon: FileText },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl font-bold whitespace-nowrap flex items-center space-x-2 transition ${
                isActive
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: REAL MONITORING */}
      {activeTab === 'monitoring' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="font-extrabold text-base text-slate-900 flex items-center space-x-2">
              <Activity className="w-5 h-5 text-red-600" />
              <span>{tx('Haqiqiy Server va API Ko\'rsatkichlari (Real-Time)', 'Показатели сервера и API в реальном времени', 'Real-time server and API metrics')}</span>
            </h3>
            <button
              onClick={loadMonitoring}
              disabled={refreshingMonitoring}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingMonitoring ? 'animate-spin' : ''}`} />
              <span>{tx('Yangilash', 'Обновить', 'Refresh')}</span>
            </button>
          </div>

          {monitoringError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {monitoringError}
            </div>
          )}

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase">{tx('Database Holati', 'Состояние базы данных', 'Database status')}</span>
              <p className="text-xl font-extrabold text-emerald-600 mt-1 flex items-center space-x-1.5">
                <Database className="w-5 h-5" />
                <span>{monitoringData?.database?.status ?? '—'}</span>
              </p>
              <span className="text-[11px] text-slate-500 block mt-1">
                Ping: <strong>{monitoringData?.database?.ping_ms ?? '—'}{monitoringData?.database?.ping_ms != null ? ' ms' : ''}</strong> ({monitoringData?.database?.engine ?? '—'})
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase">{tx('Server Latency (Avg)', 'Средняя задержка сервера', 'Server latency (avg)')}</span>
              <p className="text-xl font-extrabold text-brand-600 mt-1 flex items-center space-x-1.5">
                <Clock className="w-5 h-5" />
                <span>{monitoringData?.performance_24h?.avg_latency_ms ?? '—'}{monitoringData?.performance_24h?.avg_latency_ms != null ? ' ms' : ''}</span>
              </p>
              <span className="text-[11px] text-slate-500 block mt-1">
                {tx("24 soatlik o'rtacha javob vaqti", 'Среднее время ответа за 24 часа', 'Average response time over 24 hours')}
              </span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase">{tx("24h So'rovlar Soni", 'Запросы за 24 часа', 'Requests in 24h')}</span>
              <p className="text-xl font-extrabold text-slate-900 mt-1">
                {monitoringData?.performance_24h?.total_requests ?? 0} {tx('ta', 'шт.', 'requests')}
              </p>
              <span className="text-[11px] text-slate-400 block mt-1">{tx('Barcha API chaqiruvlari', 'Все API-вызовы', 'All API calls')}</span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-400 uppercase">{tx('Xatoliklar Darajasi', 'Уровень ошибок', 'Error rate')}</span>
              <p className="text-xl font-extrabold text-slate-900 mt-1">
                {monitoringData?.performance_24h?.error_rate_percentage ?? 0}%
              </p>
              <span className="text-[11px] text-emerald-600 font-semibold block mt-1">{monitoringData?.performance_24h?.uptime_percentage ?? 100}% Uptime</span>
            </div>
          </div>

          {/* Slowest API Endpoints Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h4 className="font-extrabold text-sm text-slate-900">{tx("Eng ko'p yuklangan API Endpointlar", 'Самые используемые API endpoint', 'Most used API endpoints')}</h4>
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-[10px] text-slate-400 uppercase font-bold">
                    <tr>
                      <th className="py-2 px-3">Endpoint</th>
                      <th className="py-2 px-3">{tx('Metod', 'Метод', 'Method')}</th>
                      <th className="py-2 px-3 text-right">{tx('So‘rovlar', 'Запросы', 'Requests')}</th>
                      <th className="py-2 px-3 text-right">{tx('O‘rtacha vaqt', 'Среднее время', 'Avg. time')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {monitoringData?.slowest_endpoints?.length ? monitoringData.slowest_endpoints.map((ep: any, idx: number) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800">{ep.endpoint}</td>
                        <td className="py-2.5 px-3"><span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold">{ep.method}</span></td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-700">{ep.req_count ?? 0}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-brand-600">{Math.round(ep.avg_time ?? 0)} ms</td>
                      </tr>
                    )) : (
                      <tr><td colSpan={4} className="py-4 text-center text-slate-400">{tx("Monitoring ma'lumotlari hali to'planmagan.", 'Данные мониторинга пока не собраны.', 'No monitoring data has been collected yet.')}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tariff Distribution */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h4 className="font-extrabold text-sm text-slate-900">{tx("Tariflar Bo'yicha O'quvchilar", 'Распределение учащихся по тарифам', 'Learners by plan')}</h4>
              <div className="space-y-3 pt-2 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between">
                  <span className="font-bold text-slate-700">FREE Tarifi</span>
                  <span className="font-extrabold text-slate-900">{superStats?.tariff_stats?.FREE ?? 0} {tx('nafar', 'чел.', 'learners')}</span>
                </div>
                <div className="p-3 bg-amber-50 rounded-xl flex items-center justify-between border border-amber-200">
                  <span className="font-bold text-amber-900">COMFORT Tarifi</span>
                  <span className="font-extrabold text-amber-900">{superStats?.tariff_stats?.COMFORT ?? 0} {tx('nafar', 'чел.', 'learners')}</span>
                </div>
                <div className="p-3 bg-indigo-50 rounded-xl flex items-center justify-between border border-indigo-200">
                  <span className="font-bold text-indigo-900">COMFORT+ VIP</span>
                  <span className="font-extrabold text-indigo-900">{superStats?.tariff_stats?.COMFORT_PLUS ?? 0} {tx('nafar', 'чел.', 'learners')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADMIN MANAGEMENT & GRANULAR PERMISSIONS */}
      {activeTab === 'admins' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">Adminlar va Ruxsatlar Boshqaruvi</h3>
              <p className="text-xs text-slate-500">Har bir admin uchun alohida granular ruxsatlar tizimi (RBAC)</p>
            </div>
            <button
              onClick={() => setShowCreateAdminModal(true)}
              className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Admin qo'shish</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Ism</th>
                  <th className="py-3 px-4">Familiya</th>
                  <th className="py-3 px-4">Login</th>
                  <th className="py-3 px-4">Telefon</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Ruxsatlar</th>
                  <th className="py-3 px-4">Holat</th>
                  <th className="py-3 px-4 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {adminsList.map((adm) => {
                  const perms = adm.admin_permissions || {};
                  return (
                    <tr key={adm.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {adm.first_name || '—'}{' '}
                        {adm.role === 'SUPERADMIN' && (
                          <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-700">
                            <Crown className="h-2.5 w-2.5" /> Superadmin
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{adm.last_name || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">@{adm.username}</td>
                      <td className="py-3 px-4 text-slate-600">{adm.phone_number || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{adm.email || '—'}</td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs text-[10px]">
                          {adminPermissionOptions.filter((opt) => Boolean(perms[opt.key])).length > 0 ? (
                            adminPermissionOptions
                              .filter((opt) => Boolean(perms[opt.key]))
                              .map((opt) => (
                                <span key={opt.key} className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded">
                                  {opt.label}
                                </span>
                              ))
                          ) : (
                            <span className="text-slate-400 italic">
                              {tx('Ruxsatlar berilmagan', 'Права не назначены', 'No permissions')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {adm.is_active ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Faol</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">Faolsiz</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {adm.role === 'SUPERADMIN' ? (
                            adm.id === user?.id ? (
                              <span className="px-2 py-1 text-[10px] font-bold text-amber-600">{tx('Siz', 'Вы', 'You')}</span>
                            ) : (
                              <button
                                onClick={() => void handleChangeSuperadminRole(adm, 'demote_superadmin')}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 transition"
                              >
                                {tx('Admin qilish', 'Сделать админом', 'Make admin')}
                              </button>
                            )
                          ) : (
                            <>
                              <button
                                onClick={() => void handleChangeSuperadminRole(adm, 'promote_to_superadmin')}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 transition inline-flex items-center gap-1"
                              >
                                <Crown className="w-3 h-3" />
                                {tx('Superadmin qilish', 'Сделать суперадмином', 'Make superadmin')}
                              </button>
                              <button
                                onClick={() => openAdminEditor(adm)}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 transition inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" />
                                {tx('Ruxsat / Parol', 'Права / пароль', 'Permissions / password')}
                              </button>
                              <button
                                onClick={() => handleToggleAdminStatus(adm.id, adm.is_active)}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 hover:bg-slate-100 transition"
                              >
                                {adm.is_active ? tx('Faolsizlantirish', 'Отключить', 'Disable') : tx('Faollashtirish', 'Активировать', 'Enable')}
                              </button>
                              <button
                                onClick={() => handleDeleteAdmin(adm)}
                                className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-red-200 text-red-700 hover:bg-red-50 transition inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                {tx('O‘chirish', 'Удалить', 'Delete')}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ALL USERS MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-extrabold text-base text-slate-900">Foydalanuvchilarni Boshqarish (Superadmin)</h3>
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                placeholder={tx('Ism, familiya, login, telefon, email...', 'Имя, фамилия, логин, телефон, email...', 'Name, surname, username, phone, email...')}
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Ism</th>
                  <th className="py-3 px-4">Familiya</th>
                  <th className="py-3 px-4">Login</th>
                  <th className="py-3 px-4">Telefon</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Toifa</th>
                  <th className="py-3 px-4">Tarif</th>
                  <th className="py-3 px-4">Holat</th>
                  <th className="py-3 px-4 text-right">Superadmin Amallari</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList
                  .filter(u => [u.username, u.first_name, u.last_name, u.phone_number, u.email]
                    .some(value => (value || '').toLowerCase().includes(userSearch.toLowerCase())))
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{u.first_name || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{u.last_name || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">
                        @{u.username}
                        <p className="text-[11px] text-slate-400">{u.role}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{u.phone_number || '—'}</td>
                      <td className="py-3 px-4 text-slate-600">{u.email || '—'}</td>
                      <td className="py-3 px-4">{u.profile?.driving_category || "B"}</td>
                      <td className="py-3 px-4 font-bold text-amber-700">{u.current_tariff?.code || "FREE"}</td>
                      <td className="py-3 px-4">
                        {!u.is_active ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700">Kutilmoqda</span>
                        ) : u.profile?.is_blocked ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">Bloklangan</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Faol</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {!u.is_active ? <button
                            onClick={() => handleUserAction(u.id, 'approve_user')}
                            className="px-2 py-1 text-[11px] font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Qabul qilish
                          </button> : <button
                            onClick={() => handleUserAction(u.id, 'toggle_block')}
                            className="px-2 py-1 text-[11px] font-bold rounded-lg border border-slate-200 hover:bg-slate-100"
                          >
                            {u.profile?.is_blocked ? "Blokdan chiqarish" : "Bloklash"}
                          </button>}
                          <button
                            onClick={() => handlePromoteToAdmin(u)}
                            title={tx("Foydalanuvchini admin qilib tayinlash", 'Назначить администратором', 'Promote to admin')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            Admin qilish
                          </button>
                          <button
                            onClick={() => void handleChangeSuperadminRole(u, 'promote_to_superadmin')}
                            title={tx('Foydalanuvchini superadmin qilib tayinlash', 'Назначить суперадминистратором', 'Promote to superadmin')}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-lg bg-amber-500 text-white hover:bg-amber-600"
                          >
                            <Crown className="w-3.5 h-3.5" />
                            Superadmin
                          </button>
                          <button
                            onClick={() => setSelectedUserForAction(u)}
                            className="px-2 py-1 text-[11px] font-bold rounded-lg bg-slate-900 text-white hover:bg-black"
                          >
                            Parol / Tarif
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            title={tx("Foydalanuvchini o'chirish", 'Удалить пользователя', 'Delete user')}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SITE SETTINGS */}
      {activeTab === 'settings' && siteSettings && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
          <SuperadminFeatureControls />

          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
            <div>
              <h3 className="font-extrabold text-sm text-amber-900">
                {tx('Eski yo‘l belgilarini qaytarish', 'Восстановить старые дорожные знаки', 'Restore old road signs')}
              </h3>
              <p className="text-[11px] text-amber-800">
                {tx("Eski SQLite bazadagi yo'q belgilar qo'shiladi. Mavjud ma'lumotlar o'chirilmaydi.", 'Добавятся только отсутствующие знаки из старой базы. Существующие данные не удаляются.', 'Only missing signs are added. Existing data is never deleted.')}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={legacyDbPath}
                onChange={(e) => setLegacyDbPath(e.target.value)}
                placeholder="/data/db.sqlite3"
                className="flex-1 px-3 py-2 text-xs rounded-xl border border-amber-200 bg-white"
              />
              <button
                onClick={() => void restoreLegacySigns(true)}
                disabled={legacySignsBusy}
                className="px-3 py-2 text-xs font-bold rounded-xl border border-amber-300 text-amber-800 hover:bg-white disabled:opacity-50"
              >
                {legacySignsBusy ? '...' : tx("Ko'rib chiqish", 'Проверить', 'Preview')}
              </button>
              <button
                onClick={() => void restoreLegacySigns(false)}
                disabled={legacySignsBusy}
                className="px-3 py-2 text-xs font-bold rounded-xl bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {tx('Qaytarish', 'Восстановить', 'Restore')}
              </button>
            </div>
            {legacySignsResult && (
              <pre className="text-[10px] whitespace-pre-wrap bg-white/70 p-2 rounded-lg">
                {JSON.stringify(legacySignsResult, null, 2)}
              </pre>
            )}
          </div>

          <div className="flex justify-between items-center pb-2 border-b border-slate-100">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">Sayt Global Sozlamalari</h3>
              <p className="text-xs text-slate-500">Sayt nomi, kontaktlar, ijtimoiy tarmoqlar va footer</p>
            </div>
            {settingsSaved && (
              <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Muvaffaqiyatli saqlandi!</span>
              </span>
            )}
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            {settingsError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{settingsError}</div>}

            {/* Maintenance / test mode */}
            <div className={`rounded-2xl border p-4 space-y-3 transition ${
              siteSettings.maintenance_mode
                ? 'border-amber-300 bg-amber-50'
                : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-extrabold text-sm text-slate-900">
                    {tx("Saytni texnik (test) rejimga o'tkazish", 'Перевести сайт в тестовый режим', 'Put the site in test mode')}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tx(
                      "Yoqilganda darhol saqlanadi va sayt tepasida ogohlantirish banneri chapga qarab harakatlanadi.",
                      'При включении сразу сохраняется, и вверху сайта появляется бегущая строка с предупреждением.',
                      'Saves immediately when enabled and a warning banner scrolls from right to left at the top of the site.',
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(siteSettings.maintenance_mode)}
                  disabled={savingSettings}
                  onClick={handleToggleMaintenance}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition disabled:opacity-60 ${
                    siteSettings.maintenance_mode ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                >
                  <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    siteSettings.maintenance_mode ? 'translate-x-6' : 'translate-x-1'
                  }`} />
                </button>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx("Banner matni (o'zbekcha)", 'Текст баннера (узбекский)', 'Banner text (Uzbek)')}
                </label>
                <textarea
                  rows={2}
                  value={siteSettings.maintenance_message_uz || ''}
                  onChange={(e) => setSiteSettings({ ...siteSettings, maintenance_message_uz: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
              </div>

              {/* Banner colour (superadmin) */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  {tx('Banner rangi', 'Цвет баннера', 'Banner colour')}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {['#fbbf24', '#ef4444', '#f97316', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7', '#111827'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      title={preset}
                      onClick={() => setSiteSettings({ ...siteSettings, maintenance_color: preset })}
                      className={`h-8 w-8 rounded-full border-2 transition ${
                        (siteSettings.maintenance_color || '#fbbf24').toLowerCase() === preset
                          ? 'border-slate-900 scale-110 shadow'
                          : 'border-white shadow-sm hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset }}
                    />
                  ))}
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(siteSettings.maintenance_color || '') ? (siteSettings.maintenance_color as string) : '#fbbf24'}
                    onChange={(e) => setSiteSettings({ ...siteSettings, maintenance_color: e.target.value })}
                    className="h-8 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                    title={tx('Boshqa rang tanlash', 'Выбрать другой цвет', 'Pick another colour')}
                  />
                  <span className="text-[11px] font-bold text-slate-500">{siteSettings.maintenance_color || '#fbbf24'}</span>
                </div>
                <div
                  className="mt-2.5 overflow-hidden rounded-lg px-3 py-1.5 text-[11px] font-bold"
                  style={{
                    backgroundColor: /^#[0-9a-fA-F]{6}$/.test(siteSettings.maintenance_color || '') ? (siteSettings.maintenance_color as string) : '#fbbf24',
                    color: '#020617',
                  }}
                >
                  {siteSettings.maintenance_message_uz || 'Sayt test rejimida ishlamoqda…'}
                </div>
                <p className="mt-1.5 text-[10px] text-slate-400">
                  {tx(
                    'Rangni tanlang va pastdagi "Saqlash" tugmasini bosing — banner darhol shu rangda chiqadi.',
                    'Выберите цвет и нажмите «Сохранить» внизу — баннер сразу изменит цвет.',
                    'Pick a colour and press "Save" below — the banner turns this colour right away.',
                  )}
                </p>
              </div>

              {siteSettings.maintenance_mode && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {tx('Banner hozir saytda ko\'rinadi', 'Баннер сейчас виден на сайте', 'The banner is visible on the site now')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sayt Nomi</label>
                <input
                  type="text"
                  value={siteSettings.site_name}
                  onChange={(e) => setSiteSettings({ ...siteSettings, site_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Telegram Kanal/Guruh</label>
                <input
                  type="text"
                  value={siteSettings.telegram_link}
                  onChange={(e) => setSiteSettings({ ...siteSettings, telegram_link: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Telefon 1</label>
                <input
                  type="text"
                  value={siteSettings.phone_1}
                  onChange={(e) => setSiteSettings({ ...siteSettings, phone_1: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Telefon 2</label>
                <input
                  type="text"
                  value={siteSettings.phone_2}
                  onChange={(e) => setSiteSettings({ ...siteSettings, phone_2: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email 1</label>
                <input
                  type="email"
                  value={siteSettings.email_1}
                  onChange={(e) => setSiteSettings({ ...siteSettings, email_1: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Instagram Havolasi</label>
                <input
                  type="text"
                  value={siteSettings.instagram_link}
                  onChange={(e) => setSiteSettings({ ...siteSettings, instagram_link: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sayt Tavsifi (O'zbekcha)</label>
              <textarea
                rows={2}
                value={siteSettings.description_uz}
                onChange={(e) => setSiteSettings({ ...siteSettings, description_uz: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow transition disabled:opacity-60"
            >
              {savingSettings ? 'Saqlanmoqda...' : 'Sozlamalarni saqlash'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'support' && <SuperadminSupportInbox />}

      {activeTab === 'knowledge' && <SuperadminKnowledgeBase />}

      {activeTab === 'tariffs' && <SuperadminTariffsManager />}
      {activeTab === 'telegram' && <SuperadminTelegramBot />}

      {/* TAB 5: AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-extrabold text-base text-slate-900">Xavfsizlik Audit Jurnali (Immutable)</h3>
              <p className="text-xs text-slate-500">Tizimdagi barcha muhim amallar, admin va login harakatlari qaydnomasi</p>
            </div>
            <button
              onClick={loadAuditLogs}
              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
            >
              Yangilash
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Vaqt</th>
                  <th className="py-3 px-4">Kim bajardi</th>
                  <th className="py-3 px-4">Amal</th>
                  <th className="py-3 px-4">Tafsilotlar</th>
                  <th className="py-3 px-4">IP Manzil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {log.actor_username || "Tizim"}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-sm truncate">{log.details}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">{log.ip_address || "127.0.0.1"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT ADMIN: PASSWORD AND GRANULAR PERMISSIONS */}
      {editingAdmin && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-extrabold text-lg text-slate-900">
                  {tx('Adminni tahrirlash', 'Редактирование администратора', 'Edit admin')}
                </h3>
                <p className="text-xs text-slate-500 mt-1">@{editingAdmin.username}</p>
              </div>
              <button onClick={() => setEditingAdmin(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleUpdateAdmin} className="space-y-5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tx('Yangi parol', 'Новый пароль', 'New password')}
                </label>
                <PasswordInput
                  showStrength
                  value={adminEditForm.password}
                  onChange={(e) => setAdminEditForm({ ...adminEditForm, password: e.target.value })}
                  placeholder={tx('O‘zgartirmasangiz bo‘sh qoldiring', 'Оставьте пустым, чтобы не менять', 'Leave blank to keep the current password')}
                  minLength={6}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  {tx('Parol kamida 6 ta belgidan iborat bo‘lsin.', 'Пароль должен содержать минимум 6 символов.', 'Password must contain at least 6 characters.')}
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-700 mb-3">
                  {tx('Admin ruxsatlari', 'Права администратора', 'Admin permissions')}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  {adminPermissionOptions.map((perm) => (
                    <label key={perm.key} className="flex items-center space-x-2 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean((adminEditForm.permissions as any)[perm.key])}
                        onChange={(e) => setAdminEditForm({
                          ...adminEditForm,
                          permissions: { ...adminEditForm.permissions, [perm.key]: e.target.checked }
                        })}
                        className="rounded border-slate-300 text-red-600 focus:ring-red-500 w-4 h-4"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-600/30 transition"
                >
                  {tx('Saqlash', 'Сохранить', 'Save changes')}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingAdmin(null)}
                  className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  {tx('Bekor qilish', 'Отмена', 'Cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE ADMIN MODAL WITH GRANULAR PERMISSIONS */}
      {showCreateAdminModal && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="font-extrabold text-lg text-slate-900">
                Yangi Admin Yaratish va Huquqlarni Belgilash
              </h3>
              <button onClick={() => setShowCreateAdminModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <XCircle className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleCreateAdmin} className="space-y-5 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ism</label>
                  <input
                    type="text"
                    required
                    value={adminForm.first_name}
                    onChange={(e) => setAdminForm({ ...adminForm, first_name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Familiya</label>
                  <input
                    type="text"
                    required
                    value={adminForm.last_name}
                    onChange={(e) => setAdminForm({ ...adminForm, last_name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Admin Login</label>
                  <input
                    type="text"
                    required
                    value={adminForm.username}
                    onChange={(e) => setAdminForm({ ...adminForm, username: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Boshlang'ich Parol</label>
                  <PasswordInput
                    required
                    showStrength
                    minLength={6}
                    value={adminForm.password}
                    onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Granular Permissions Checkboxes */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <h4 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
                  Admin Uchun Alohida Ruxsatlar Tizimi (RBAC):
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {adminPermissionOptions.map((perm) => (
                    <label key={perm.key} className="flex items-center space-x-2 text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean((adminForm.permissions as any)[perm.key])}
                        onChange={(e) => setAdminForm({
                          ...adminForm,
                          permissions: { ...adminForm.permissions, [perm.key]: e.target.checked }
                        })}
                        className="rounded border-slate-300 text-red-600 focus:ring-red-500 w-4 h-4"
                      />
                      <span>{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-600/30 transition"
                >
                  Adminni yaratish
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateAdminModal(false)}
                  className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl"
                >
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* USER ACTION MODAL (Password Reset / Tariff Assignment) */}
      {selectedUserForAction && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-slate-900">
              @{selectedUserForAction.username} hisobini boshqarish
            </h3>

            {/* Reset Password */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <span className="font-bold text-xs text-slate-800 block">Parolni xavfsiz qayta tiklash:</span>
              <PasswordInput
                showStrength
                placeholder="Yangi parol (kamida 6 ta belgi)..."
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <button
                onClick={() => handleUserAction(selectedUserForAction.id, 'reset_password', { new_password: newPasswordInput })}
                disabled={!newPasswordInput || newPasswordInput.length < 6}
                className="w-full py-2 bg-slate-900 text-white font-bold text-xs rounded-xl disabled:opacity-40"
              >
                Parolni o'zgartirish
              </button>
            </div>

            {/* Assign Tariff */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
              <span className="font-bold text-xs text-slate-800 block">Tarif biriktirish:</span>
              <div className="flex gap-2 text-xs">
                {['FREE', 'COMFORT', 'COMFORT_PLUS'].map((code) => (
                  <button
                    key={code}
                    onClick={() => handleUserAction(selectedUserForAction.id, 'assign_tariff', { plan_code: code, days: 30 })}
                    className="flex-1 py-2 bg-white hover:bg-amber-50 border border-slate-200 font-bold rounded-xl"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setSelectedUserForAction(null)}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
            >
              Yopish
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
