import React, { useEffect, useState } from 'react';
import { toast } from '../components/Toast';
import apiClient, { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  LayoutDashboard, Users, Award, BookOpen, ShieldCheck, Play,
  Clock, MessageSquare, Download, Upload, Plus, Search, Trash2,
  AlertTriangle, X, Filter, Edit, Eye, CheckCircle2, Image as ImageIcon, Send
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { t, language } = useLanguage();
  const { siteSettings, setSiteSettingsData } = useSiteSettings();
  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;

  // Admin forms accept links *and* files. When a file is selected the request
  // is sent as multipart/form-data; otherwise it stays plain JSON.
  const buildSavePayload = (
    fields: Record<string, any>,
    files: Record<string, File | null>,
  ) => {
    const hasFile = Object.values(files).some(Boolean);
    if (!hasFile) {
      return { payload: fields as any, config: undefined as any };
    }
    const data = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      data.append(key, String(value));
    });
    Object.entries(files).forEach(([key, file]) => {
      if (file) data.append(key, file);
    });
    return {
      payload: data as any,
      config: { headers: { 'Content-Type': 'multipart/form-data' } } as any,
    };
  };

  // Media URLs can be returned as http:// by the proxy; force https so the
  // browser does not block them as mixed content on the https site.
  const httpsUrl = (url?: string | null) => url ? url.replace(/^http:\/\//i, 'https://') : '';

  const can = (permission: string) => user?.role === 'SUPERADMIN' || Boolean((user?.admin_permissions as any)?.[permission]);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'tests' | 'lessons' | 'signs' | 'practical' | 'attendance' | 'support'>('overview');
  const [stats, setStats] = useState<any>(null);
  const [maintenanceSaving, setMaintenanceSaving] = useState(false);

  // Users tab state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');

  // Tests & Questions tab state
  const [testsList, setTestsList] = useState<any[]>([]);
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [questionsList, setQuestionsList] = useState<any[]>([]);
  const [selectedTestForQuestions, setSelectedTestForQuestions] = useState<any | null>(null);
  const [testDetail, setTestDetail] = useState<any | null>(null);
  const [testDetailQuestions, setTestDetailQuestions] = useState<any[]>([]);
  const [testDetailLoading, setTestDetailLoading] = useState(false);

  // Modals for Tests & Questions
  const [showCreateTestModal, setShowCreateTestModal] = useState(false);
  const [editingTest, setEditingTest] = useState<any | null>(null);
  const [newTestForm, setNewTestForm] = useState({
    title_uz: '',
    test_type: 'TEMPLATE',
    category: '',
    driving_category: 'B',
    duration_minutes: 20,
    passing_score_percent: 70,
    question_count: 20,
    tariff_restriction: 'ALL',
  });

  const [showAddQuestionModal, setShowAddQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<any | null>(null);
  const [questionPreview, setQuestionPreview] = useState<any | null>(null);
  const [questionImageFile, setQuestionImageFile] = useState<File | null>(null);
  const [questionImagePreview, setQuestionImagePreview] = useState<string | null>(null);
  const [newQuestionForm, setNewQuestionForm] = useState({
    category: '',
    text_uz: '',
    explanation_uz: '',
    time_limit_seconds: 60,
    opt_a: '',
    opt_b: '',
    opt_c: '',
    opt_d: '',
    correct_opt: 'A',
  });

  // Excel Import state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importType, setImportType] = useState<'questions' | 'tests' | 'practical_videos'>('questions');
  const [importTestId, setImportTestId] = useState<string>('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<any | null>(null);
  const [importing, setImporting] = useState(false);

  // Lessons tab state
  const [lessonsList, setLessonsList] = useState<any[]>([]);
  const [showCreateLessonModal, setShowCreateLessonModal] = useState(false);
  const [editingLesson, setEditingLesson] = useState<any | null>(null);
  const [lessonForm, setLessonForm] = useState({
    title_uz: '',
    description_uz: '',
    category: 'Umumiy qoidalar',
    video_url: '',
    duration_minutes: 25,
    order: 1,
  });
  // Files are uploaded in the same request (multipart/form-data) when selected.
  const [lessonVideoFile, setLessonVideoFile] = useState<File | null>(null);
  const [lessonCoverFile, setLessonCoverFile] = useState<File | null>(null);

  // Signs tab state
  const [signsList, setSignsList] = useState<any[]>([]);
  const [signSearch, setSignSearch] = useState('');
  const [showCreateSignModal, setShowCreateSignModal] = useState(false);
  const [editingSign, setEditingSign] = useState<any | null>(null);
  const [signForm, setSignForm] = useState({
    sign_number: '',
    name_uz: '',
    category: 'WARNING',
    purpose_uz: '',
    description_uz: '',
    image_url: '',
    is_active: true,
  });
  const [signImageFile, setSignImageFile] = useState<File | null>(null);

  // Practical Videos tab state
  const [practicalList, setPracticalList] = useState<any[]>([]);
  const [showCreatePracticalModal, setShowCreatePracticalModal] = useState(false);
  const [editingPractical, setEditingPractical] = useState<any | null>(null);
  const [practicalForm, setPracticalForm] = useState({
    title_uz: '',
    description: '',
    category: 'Avtodrom mashqlari',
    video_url: '',
    thumbnail_url: '',
    duration_minutes: 15,
    license_category: 'B',
  });
  const [practicalVideoFile, setPracticalVideoFile] = useState<File | null>(null);
  const [practicalThumbFile, setPracticalThumbFile] = useState<File | null>(null);

  // Attendance tab state
  const [attendanceLogs, setAttendanceLogs] = useState<any[]>([]);

  // Support Tickets tab state
  const [ticketsList, setTicketsList] = useState<any[]>([]);
  const [replyTicketModal, setReplyTicketModal] = useState<any | null>(null);
  const [ticketReplyText, setTicketReplyText] = useState('');
  const [selectedSupportTicket, setSelectedSupportTicket] = useState<any | null>(null);
  const [supportReplyText, setSupportReplyText] = useState('');
  const [supportSending, setSupportSending] = useState(false);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    refreshUser();
    const handleFocus = () => refreshUser();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  useEffect(() => {
    loadDashboardStats();
    loadCategories();
  }, [user]);

  useEffect(() => {
    const allowedTabIds = new Set(adminTabs.map((tab) => tab.id));
    if (!allowedTabIds.has(activeTab)) {
      setActiveTab('overview');
      return;
    }
    loadTabData(activeTab);
  }, [activeTab, user]);

  const loadDashboardStats = () => {
    if (can('can_view_reports')) {
      apiClient.get('/auth/dashboard/admin-stats/').then(res => setStats(res.data)).catch(() => setStats(null));
    } else {
      setStats(null);
    }
  };

  const loadCategories = () => {
    if (!can('can_manage_tests')) return;
    apiClient.get('/tests/categories/').then(res => setCategoriesList(res.data.results || res.data || [])).catch(() => {});
  };

  const loadTabData = (tab: string) => {
    if (tab === 'tests' && !can('can_manage_tests') && !can('can_delete_tests')) return;

    const requiredPermission: Record<string, string> = {
      users: 'can_view_users',
      lessons: 'can_manage_lessons',
      signs: 'can_manage_road_signs',
      practical: 'can_manage_videos',
      attendance: 'can_view_attendance',
      support: 'can_reply_support',
    };
    if (requiredPermission[tab] && !can(requiredPermission[tab])) return;

    if (tab === 'users') {
      apiClient.get('/auth/users/').then(res => setUsersList(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'tests') {
      apiClient.get('/tests/tests/').then(res => setTestsList(res.data.results || res.data || [])).catch(() => {});
      apiClient.get('/tests/questions/').then(res => setQuestionsList(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'lessons') {
      apiClient.get('/materials/lessons/').then(res => setLessonsList(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'signs') {
      const signApiBase = API_BASE_URL === '/api' ? 'https://fastprava-uz.itc-host.uz/api' : API_BASE_URL;
      apiClient.get(`${signApiBase}/materials/road-signs/?t=${Date.now()}`).then(res => setSignsList(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'practical') {
      apiClient.get('/materials/practical-videos/').then(res => setPracticalList(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'attendance') {
      apiClient.get('/attendance/logs/').then(res => setAttendanceLogs(res.data.results || res.data || [])).catch(() => {});
    } else if (tab === 'support') {
      apiClient.get('/support/tickets/').then(res => {
        const list = res.data.results || res.data || [];
        setTicketsList(list);
        if (list.length > 0 && !selectedSupportTicket) {
          openSupportTicket(list[0]);
        }
      }).catch(() => {});
    }
  };

  const adminTabs = [
    { id: 'overview', label: tx('Boshqaruv paneli', 'Панель управления', 'Dashboard'), icon: LayoutDashboard },
    { id: 'users', label: tx('Foydalanuvchilar', 'Пользователи', 'Users'), icon: Users, permission: 'can_view_users' },
    { id: 'tests', label: tx('Shablon va Aralash testlar', 'Шаблонные и смешанные тесты', 'Template and mixed tests'), icon: Award, visible: can('can_manage_tests') || can('can_delete_tests') },
    { id: 'lessons', label: t.lessons_title, icon: BookOpen, permission: 'can_manage_lessons' },
    { id: 'signs', label: tx('Yo‘l belgilari', 'Дорожные знаки', 'Road signs'), icon: ShieldCheck, permission: 'can_manage_road_signs' },
    { id: 'practical', label: t.practical_title, icon: Play, permission: 'can_manage_videos' },
    { id: 'attendance', label: t.attendance_title, icon: Clock, permission: 'can_view_attendance' },
  ].filter((tab) => (tab.visible !== undefined ? tab.visible : !tab.permission || can(tab.permission)));

  const handleDownloadTemplate = async (type: string) => {
    try {
      // Use the authenticated API client. Opening the URL directly in a new
      // tab drops the Bearer token and the Django endpoint correctly returns 401.
      const response = await apiClient.get(`/tests/excel/template/${type}/`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `fastprava_${type}_shabloni.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast(tx('Excel shablonini yuklab bo‘lmadi. Qayta tizimga kiring va urinib ko‘ring.', 'Не удалось скачать шаблон Excel. Войдите в систему и попробуйте снова.', 'Could not download the Excel template. Please sign in again and retry.'));
    }
  };

  const handleExcelImport = async (dryRun: boolean) => {
    if (!importFile) return;
    setImporting(true);

    const formData = new FormData();
    formData.append('file', importFile);
    formData.append('dry_run', dryRun ? 'true' : 'false');
    if (importType === 'questions' && importTestId) {
      formData.append('test_id', importTestId);
    }

    try {
      const endpoint = importType === 'tests'
        ? '/tests/excel/import/tests/'
        : importType === 'questions'
        ? '/tests/excel/import/questions/'
        : '/materials/practical-videos/import_excel/';

      const res = await apiClient.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      if (!dryRun && res.data.success) {
        toast(res.data.message || tx('Import muvaffaqiyatli yakunlandi!', 'Импорт успешно завершён!', 'Import completed successfully!'));
        setShowImportModal(false);
        setImportFile(null);
        setImportResult(null);
        loadTabData('tests');
        loadTabData('practical');
      }
    } catch (err: any) {
      setImportResult(err.response?.data || { success: false, errors: [tx('Importda xatolik yuz berdi.', 'Ошибка импорта.', 'Import failed.')] });
    } finally {
      setImporting(false);
    }
  };

  // CREATE TEST
  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: any = { ...newTestForm };
      if (editingTest) {
        payload.category = payload.category || null;
        await apiClient.patch(`/tests/tests/${editingTest.id}/`, payload);
        resetTestForm();
        setShowCreateTestModal(false);
        loadTabData('tests');
        toast(tx('Test tahrirlandi!', 'Тест обновлён!', 'Test updated!'));
        return;
      }
      if (!payload.category) delete payload.category;
      const response = await apiClient.post('/tests/tests/', payload);
      const createdTest = response.data;
      resetTestForm();
      setShowCreateTestModal(false);
      // Select the new test so the next question is linked to this test.
      setSelectedTestForQuestions(createdTest);
      setNewQuestionForm((previous) => ({
        ...previous,
        category: createdTest.category ? String(createdTest.category) : '',
      }));
      setShowAddQuestionModal(true);
      loadTabData('tests');
      toast(tx('Test muvaffaqiyatli yaratildi!', 'Тест успешно создан!', 'Test created successfully!'));
    } catch {
      toast(tx('Test yaratishda xatolik.', 'Ошибка создания теста.', 'Could not create the test.'));
    }
  };

  // DELETE TEST
  const handleDeleteTest = async (testId: number) => {
    if (!confirm(tx("Haqiqatan ham ushbu testni o'chirmoqchimisiz?", 'Вы действительно хотите удалить этот тест?', 'Do you really want to delete this test?'))) return;
    try {
      await apiClient.delete(`/tests/tests/${testId}/`);
      loadTabData('tests');
    } catch {
      toast(tx("O'chirishda xatolik yuz berdi.", 'Ошибка удаления.', 'Could not delete it.'));
    }
  };

  const resetTestForm = () => {
    setEditingTest(null);
    setNewTestForm({
      title_uz: '',
      test_type: 'TEMPLATE',
      category: '',
      driving_category: 'B',
      duration_minutes: 20,
      passing_score_percent: 70,
      question_count: 20,
      tariff_restriction: 'ALL',
    });
  };

  const openTestEditor = (test: any) => {
    setEditingTest(test);
    setNewTestForm({
      title_uz: test.title_uz || '',
      test_type: test.test_type || 'TEMPLATE',
      category: test.category ? String(test.category) : '',
      driving_category: test.driving_category || 'B',
      duration_minutes: test.duration_minutes || 20,
      passing_score_percent: test.passing_score_percent || 70,
      question_count: test.question_count || 20,
      tariff_restriction: test.tariff_restriction || 'ALL',
    });
    setShowCreateTestModal(true);
  };

  const openTestDetail = (test: any) => {
    if (!test) return;
    setTestDetail(test);
    setTestDetailQuestions([]);
    setTestDetailLoading(true);
    apiClient
      .get(`/tests/tests/${test.id}/questions/`)
      .then((res) => {
        setTestDetail(res.data.test || test);
        setTestDetailQuestions(res.data.questions || []);
      })
      .catch(() => setTestDetailQuestions([]))
      .finally(() => setTestDetailLoading(false));
  };

  const resetQuestionForm = () => {
    setEditingQuestion(null);
    setSelectedTestForQuestions(null);
    setQuestionImageFile(null);
    if (questionImagePreview && questionImagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(questionImagePreview);
    }
    setQuestionImagePreview(null);
    setNewQuestionForm({
      category: '', text_uz: '', explanation_uz: '', time_limit_seconds: 60,
      opt_a: '', opt_b: '', opt_c: '', opt_d: '', correct_opt: 'A'
    });
  };

  const closeQuestionModal = () => {
    setShowAddQuestionModal(false);
    resetQuestionForm();
  };

  const openQuestionEditor = (question: any) => {
    const options = [...(question.options || [])].sort(
      (a: any, b: any) => (a.order ?? 0) - (b.order ?? 0)
    );
    const correctIndex = options.findIndex((option: any) => option.is_correct);
    const correctLetter = ['A', 'B', 'C', 'D'][correctIndex >= 0 ? correctIndex : 0];
    const linkedTest = testsList.find((test) => String(test.id) === String(question.test)) || null;

    setEditingQuestion(question);
    setSelectedTestForQuestions(linkedTest);
    setQuestionImageFile(null);
    if (questionImagePreview && questionImagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(questionImagePreview);
    }
    setQuestionImagePreview(question.image || null);
    setNewQuestionForm({
      category: question.category ? String(question.category) : '',
      text_uz: question.text_uz || '',
      explanation_uz: question.explanation_uz || '',
      time_limit_seconds: question.time_limit_seconds || 60,
      opt_a: options[0]?.text_uz || '',
      opt_b: options[1]?.text_uz || '',
      opt_c: options[2]?.text_uz || '',
      opt_d: options[3]?.text_uz || '',
      correct_opt: correctLetter,
    });
    setShowAddQuestionModal(true);
  };

  // ADD / EDIT QUESTION
  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      const catId = newQuestionForm.category || (categoriesList[0]?.id ? String(categoriesList[0].id) : '');
      if (catId) formData.append('category', catId);
      if (selectedTestForQuestions) {
        formData.append('test', String(selectedTestForQuestions.id));
      }
      formData.append('text_uz', newQuestionForm.text_uz);
      formData.append('explanation_uz', newQuestionForm.explanation_uz);
      formData.append('time_limit_seconds', String(newQuestionForm.time_limit_seconds));
      formData.append('driving_category', 'B');
      // Questions created/edited from the admin panel must be immediately
      // available in the selected test.
      formData.append('is_active', 'true');

      if (questionImageFile) {
        formData.append('image', questionImageFile);
      }

      const options = [
        { text_uz: newQuestionForm.opt_a, is_correct: newQuestionForm.correct_opt === 'A', order: 0 },
        { text_uz: newQuestionForm.opt_b, is_correct: newQuestionForm.correct_opt === 'B', order: 1 },
        { text_uz: newQuestionForm.opt_c, is_correct: newQuestionForm.correct_opt === 'C', order: 2 },
        { text_uz: newQuestionForm.opt_d, is_correct: newQuestionForm.correct_opt === 'D', order: 3 },
      ];
      formData.append('options', JSON.stringify(options));

      const wasEditing = Boolean(editingQuestion);
      let savedQuestion: any = null;
      if (wasEditing) {
        const response = await apiClient.patch(`/tests/questions/${editingQuestion.id}/`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        savedQuestion = response.data;
      } else {
        const response = await apiClient.post('/tests/questions/', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        savedQuestion = response.data;
      }

      closeQuestionModal();
      loadTabData('tests');
      if (testDetail) openTestDetail(testDetail);
      // Show exactly how the saved question will appear to a student.
      if (savedQuestion) {
        setQuestionPreview({ ...savedQuestion, image: savedQuestion.image || null });
      }
      toast(wasEditing
        ? tx("Savol tahrirlandi!", 'Вопрос обновлён!', 'Question updated!')
        : tx("Yangi savol muvaffaqiyatli qo'shildi!", 'Новый вопрос успешно добавлен!', 'New question added successfully!'));
    } catch {
      toast(editingQuestion
        ? tx("Savolni saqlashda xatolik.", 'Ошибка при сохранении вопроса.', 'Could not save the question.')
        : tx("Savol qo'shishda xatolik.", 'Ошибка добавления вопроса.', 'Could not add the question.'));
    }
  };

  // DELETE QUESTION
  const handleDeleteQuestion = async (qId: number) => {
    if (!confirm(tx("Savolni o'chirishni tasdiqlaysizmi?", 'Подтвердить удаление вопроса?', 'Confirm deleting the question?'))) return;
    try {
      await apiClient.delete(`/tests/questions/${qId}/`);
      loadTabData('tests');
      if (testDetail) openTestDetail(testDetail);
    } catch {
      toast("O'chirishda xatolik.");
    }
  };

  // CREATE LESSON
  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasVideo = Boolean(
      lessonForm.video_url.trim() || lessonVideoFile || editingLesson?.video_file || editingLesson?.video_url
    );
    if (!hasVideo) {
      toast(tx(
        "Video havolasini kiriting yoki video fayl yuklang.",
        'Введите ссылку на видео или загрузите видеофайл.',
        'Enter a video link or upload a video file.'
      ));
      return;
    }
    try {
      const { payload, config } = buildSavePayload(
        { ...lessonForm, video_url: lessonForm.video_url.trim() },
        { video_file: lessonVideoFile, cover_image: lessonCoverFile },
      );
      if (editingLesson) {
        await apiClient.patch(`/materials/lessons/${editingLesson.id}/`, payload, config);
        setEditingLesson(null);
        setShowCreateLessonModal(false);
        setLessonVideoFile(null);
        setLessonCoverFile(null);
        loadTabData('lessons');
        toast(tx('Darslik tahrirlandi!', 'Урок обновлён!', 'Lesson updated!'));
        return;
      }
      await apiClient.post('/materials/lessons/', payload, config);
      setShowCreateLessonModal(false);
      setLessonVideoFile(null);
      setLessonCoverFile(null);
      loadTabData('lessons');
      toast(tx("Video darslik qo'shildi!", 'Видеоурок добавлен!', 'Video lesson added!'));
    } catch {
      toast(tx("Darslik qo'shishda xatolik.", 'Ошибка добавления урока.', 'Could not add the lesson.'));
    }
  };

  // DELETE LESSON
  const handleDeleteLesson = async (lessonId: number) => {
    if (!confirm("Ushbu darslikni o'chirishni tasdiqlaysizmi?")) return;
    try {
      await apiClient.delete(`/materials/lessons/${lessonId}/`);
      loadTabData('lessons');
    } catch {
      toast("O'chirishda xatolik.");
    }
  };

  const openLessonEditor = (lesson: any) => {
    setEditingLesson(lesson);
    setLessonVideoFile(null);
    setLessonCoverFile(null);
    setLessonForm({
      title_uz: lesson.title_uz || '',
      description_uz: lesson.description_uz || '',
      category: lesson.category || 'Umumiy qoidalar',
      video_url: lesson.video_url || '',
      duration_minutes: lesson.duration_minutes || 15,
      order: lesson.order || 1,
    });
    setShowCreateLessonModal(true);
  };

  // CREATE ROAD SIGN
  const handleCreateSign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { payload, config } = buildSavePayload(
        { ...signForm, image_url: signForm.image_url.trim() },
        { sign_image: signImageFile },
      );
      if (editingSign) {
        const response = await apiClient.patch(`/materials/road-signs/${editingSign.id}/`, payload, config);
        const saved = response.data;
        setSignsList(prev => prev.map(sign => sign.id === saved?.id ? { ...sign, ...saved } : sign));
        localStorage.setItem('fastprava_signs_updated', JSON.stringify({
          t: Date.now(), category: saved?.category || 'ALL',
        }));
        setEditingSign(null);
        setShowCreateSignModal(false);
        setSignImageFile(null);
        loadTabData('signs');
        toast(tx("Yo'l belgisi tahrirlandi!", 'Знак обновлён!', 'Road sign updated!'));
        return;
      }
      const response = await apiClient.post('/materials/road-signs/', payload, config);
      const created = response.data;
      // Show the saved sign immediately from the POST response, even if the
      // following catalogue request is served from a stale cache.
      if (created?.id) {
        setSignsList(prev => [created, ...prev.filter(sign => sign.id !== created.id)]);
        localStorage.setItem('fastprava_signs_updated', JSON.stringify({
          t: Date.now(), category: created.category || 'ALL',
        }));
      }
      setEditingSign(null);
      setShowCreateSignModal(false);
      setSignImageFile(null);
      setSignForm({ sign_number: '', name_uz: '', category: 'WARNING', purpose_uz: '', description_uz: '', image_url: '', is_active: true });
      loadTabData('signs');
      toast(tx("Yo'l belgisi qo'shildi!", 'Дорожный знак добавлен!', 'Road sign added!'));
    } catch (err: any) {
      const data = err.response?.data;
      let detail = data?.error || data?.detail;
      if (!detail && data && typeof data === 'object') {
        detail = Object.entries(data)
          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value[0] : value}`)
          .join('; ');
      }
      toast(detail || tx("Belgi qo'shishda xatolik.", 'Ошибка добавления знака.', 'Could not add the sign.'));
    }
  };

  // DELETE ROAD SIGN
  const handleDeleteSign = async (signId: number) => {
    if (!confirm("Ushbu yo'l belgisini o'chirmoqchimisiz?")) return;
    try {
      await apiClient.delete(`/materials/road-signs/${signId}/`);
      setSignsList(prev => prev.filter(sign => sign.id !== signId));
      localStorage.setItem('fastprava_signs_updated', String(Date.now()));
      loadTabData('signs');
    } catch {
      toast("O'chirishda xatolik.");
    }
  };

  const openCreateSign = () => {
    setEditingSign(null);
    setSignImageFile(null);
    setSignForm({ sign_number: '', name_uz: '', category: 'WARNING', purpose_uz: '', description_uz: '', image_url: '', is_active: true });
    setShowCreateSignModal(true);
  };

  const openSignEditor = (sign: any) => {
    setEditingSign(sign);
    setSignImageFile(null);
    setSignForm({
      sign_number: sign.sign_number || '',
      name_uz: sign.name_uz || '',
      category: sign.category || 'WARNING',
      purpose_uz: sign.purpose_uz || '',
      description_uz: sign.description_uz || '',
      image_url: sign.image_url || '',
      is_active: sign.is_active !== false,
    });
    setShowCreateSignModal(true);
  };

  // CREATE PRACTICAL VIDEO
  const handleCreatePractical = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasVideo = Boolean(
      practicalForm.video_url.trim() || practicalVideoFile || editingPractical?.video_file || editingPractical?.video_url
    );
    if (!hasVideo) {
      toast(tx(
        "Video havolasini kiriting yoki video fayl yuklang.",
        'Введите ссылку на видео или загрузите видеофайл.',
        'Enter a video link or upload a video file.'
      ));
      return;
    }
    try {
      const { payload, config } = buildSavePayload(
        {
          ...practicalForm,
          video_url: practicalForm.video_url.trim(),
          thumbnail_url: practicalForm.thumbnail_url.trim(),
        },
        { video_file: practicalVideoFile, thumbnail: practicalThumbFile },
      );
      if (editingPractical) {
        await apiClient.patch(`/materials/practical-videos/${editingPractical.id}/`, payload, config);
        setEditingPractical(null);
        setShowCreatePracticalModal(false);
        setPracticalVideoFile(null);
        setPracticalThumbFile(null);
        loadTabData('practical');
        toast(tx('Amaliy video tahrirlandi!', 'Практическое видео обновлено!', 'Practical video updated!'));
        return;
      }
      await apiClient.post('/materials/practical-videos/', payload, config);
      setShowCreatePracticalModal(false);
      setPracticalVideoFile(null);
      setPracticalThumbFile(null);
      loadTabData('practical');
      toast(tx("Amaliy video darslik qo'shildi!", 'Практическое видео добавлено!', 'Practical video added!'));
    } catch {
      toast(tx("Video qo'shishda xatolik.", 'Ошибка добавления видео.', 'Could not add the video.'));
    }
  };

  // DELETE PRACTICAL VIDEO
  const handleDeletePractical = async (vidId: number) => {
    if (!confirm("Amaliy videoni o'chirishni tasdiqlaysizmi?")) return;
    try {
      await apiClient.delete(`/materials/practical-videos/${vidId}/`);
      loadTabData('practical');
    } catch {
      toast("O'chirishda xatolik.");
    }
  };

  const openPracticalEditor = (video: any) => {
    setEditingPractical(video);
    setPracticalVideoFile(null);
    setPracticalThumbFile(null);
    setPracticalForm({
      title_uz: video.title_uz || '',
      description: video.description || '',
      category: video.category || 'Avtodrom mashqlari',
      video_url: video.video_url || '',
      thumbnail_url: video.thumbnail_url || '',
      duration_minutes: video.duration_minutes || 15,
      license_category: video.license_category || 'B',
    });
    setShowCreatePracticalModal(true);
  };

  // REPLY SUPPORT TICKET
  const handleReplyTicket = async () => {
    if (!replyTicketModal || !ticketReplyText.trim()) return;
    try {
      await apiClient.post(`/support/tickets/${replyTicketModal.id}/reply/`, {
        message: ticketReplyText.trim(),
      });
      setReplyTicketModal(null);
      setTicketReplyText('');
      loadTabData('support');
      toast(tx("Javob foydalanuvchiga yuborildi!", 'Ответ отправлен пользователю!', 'Reply sent to the user!'));
    } catch {
      toast(tx("Javob yuborishda xatolik.", 'Ошибка отправки ответа.', 'Could not send the reply.'));
    }
  };

  // Support chat: open a conversation and load its replies.
  const openSupportTicket = async (ticket: any) => {
    setSelectedSupportTicket(ticket);
    try {
      const res = await apiClient.get(`/support/tickets/${ticket.id}/`);
      setSelectedSupportTicket(res.data);
    } catch {
      // keep the list item data if the detail request fails
    }
  };

  const handleSendSupportReply = async () => {
    if (!selectedSupportTicket || !supportReplyText.trim() || supportSending) return;
    setSupportSending(true);
    try {
      await apiClient.post(`/support/tickets/${selectedSupportTicket.id}/reply/`, {
        message: supportReplyText.trim(),
      });
      setSupportReplyText('');
      const res = await apiClient.get(`/support/tickets/${selectedSupportTicket.id}/`);
      setSelectedSupportTicket(res.data);
      apiClient.get('/support/tickets/')
        .then((r) => setTicketsList(r.data.results || r.data || []))
        .catch(() => {});
    } catch {
      toast(tx("Javob yuborishda xatolik.", 'Ошибка отправки ответа.', 'Could not send the reply.'));
    } finally {
      setSupportSending(false);
    }
  };

  const handleUserAction = async (userId: number, action: string, data = {}) => {
    try {
      await apiClient.post(`/auth/users/${userId}/${action}/`, data);
      loadTabData('users');
    } catch (err: any) {
      toast(err.response?.data?.error || tx('Amalni bajarishda xatolik.', 'Ошибка выполнения действия.', 'Action failed.'), 'error');
    }
  };

  const handleToggleMaintenance = async () => {
    if (maintenanceSaving) return;
    const next = !siteSettings.maintenance_mode;
    const previous = siteSettings;
    setSiteSettingsData({ maintenance_mode: next });
    setMaintenanceSaving(true);
    try {
      const response = await apiClient.patch('/system/site-settings/', {
        maintenance_mode: next,
        maintenance_message_uz: siteSettings.maintenance_message_uz || '',
        maintenance_message_ru: siteSettings.maintenance_message_ru || '',
        maintenance_message_en: siteSettings.maintenance_message_en || '',
      });
      setSiteSettingsData(response.data);
    } catch (err: any) {
      setSiteSettingsData(previous);
      toast(err.response?.data?.detail || tx("Test rejimini o'zgartirishda xatolik.", 'Ошибка изменения тестового режима.', 'Could not change test mode.'), 'error');
    } finally {
      setMaintenanceSaving(false);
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
      if (selectedSupportTicket?.user === target.id) setSelectedSupportTicket(null);
      loadTabData('users');
    } catch (err: any) {
      toast(err.response?.data?.detail || tx("Foydalanuvchini o'chirishda xatolik.", 'Ошибка удаления пользователя.', 'Could not delete the user.'), 'error');
    }
  };

  const supportFullName = (ticket: any) =>
    `${ticket?.first_name || ''} ${ticket?.last_name || ''}`.trim() || ticket?.username || '-';

  const renderSupportAvatar = (ticket: any, sizeClass = 'w-10 h-10') => {
    if (ticket?.avatar) {
      return <img loading="lazy" decoding="async" src={ticket.avatar} alt="" className={`${sizeClass} rounded-full object-cover border border-slate-200 dark:border-slate-700`} />;
    }
    return (
      <div className={`${sizeClass} flex items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300 font-extrabold`}>
        {supportFullName(ticket).charAt(0).toUpperCase()}
      </div>
    );
  };

  const supportStatusClass = (status: string) => {
    if (status === 'NEW') return 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300';
    if (status === 'IN_PROGRESS') return 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
    if (status === 'RESOLVED') return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300';
    return 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Admin Header */}
      <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl border border-slate-800">
        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-extrabold shadow-lg">
            <LayoutDashboard className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-extrabold">{tx('FASTPRAVA LMS Admin Boshqaruvi', 'Панель администратора FASTPRAVA LMS', 'FASTPRAVA LMS Admin Panel')}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                ADMIN
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {tx('Admin:', 'Администратор:', 'Admin:')} <strong className="text-white">{user?.username}</strong> • {tx("To'liq modullar boshqaruvi", 'Полное управление модулями', 'Full module management')}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-2 text-xs">
          {can('can_manage_tests') && <button
            onClick={() => handleDownloadTemplate('questions')}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl flex items-center space-x-1.5 transition border border-slate-700"
          >
            <Download className="w-3.5 h-3.5 text-brand-400" />
            <span>{tx('Savollar shabloni (Excel)', 'Шаблон вопросов (Excel)', 'Question template (Excel)')}</span>
          </button>}
          {can('can_manage_tests') && <button
            onClick={() => { setImportType('questions'); setImportTestId(''); setImportFile(null); setImportResult(null); setShowImportModal(true); }}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center space-x-1.5 transition shadow"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Excel import</span>
          </button>}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 text-xs">
        {adminTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2.5 rounded-xl font-bold whitespace-nowrap flex items-center space-x-2 transition ${
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {can('can_view_reports') ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs text-slate-400 font-semibold block">{tx("Jami o'quvchilar", 'Всего учащихся', 'Total learners')}</span>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{stats?.total_users || 0}</p>
              <span className="text-[11px] text-emerald-600 font-semibold block mt-1">{tx('Bugun faol:', 'Активны сегодня:', 'Active today:')} {stats?.active_users || 0}</span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs text-slate-400 font-semibold block">{tx("Bugun ro'yxatdan o'tganlar", 'Зарегистрированы сегодня', 'Registered today')}</span>
              <p className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">{stats?.today_registered || 0}</p>
              <span className="text-[11px] text-slate-400 block mt-1">{tx('Yangi hisoblar', 'Новые аккаунты', 'New accounts')}</span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs text-slate-400 font-semibold block">{tx('Topshirilgan testlar', 'Пройдено тестов', 'Tests taken')}</span>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">{stats?.tests_taken_count || 0}</p>
              <span className="text-[11px] text-slate-500 block mt-1">{tx("O'rtacha natija:", 'Средний результат:', 'Average score:')} {stats?.avg_score || 0}%</span>
            </div>

          </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-xs text-slate-500 dark:text-slate-400">
              {tx("Hisobotlar va statistika bo'limi uchun ruxsat berilmagan. Mavjud ruxsatlaringiz bo'yicha yuqoridagi bo'limlardan foydalaning.", 'Нет доступа к отчётам и статистике. Используйте доступные вам разделы выше.', 'Reports access is disabled. Use your permitted tabs above.')}
            </div>
          )}

          {/* Test-mode banner control for admins */}
          <div className={`p-5 rounded-2xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            siteSettings.maintenance_mode
              ? 'bg-amber-50 border-amber-300 dark:bg-amber-950/30 dark:border-amber-800'
              : 'bg-white border-slate-200 dark:bg-slate-900 dark:border-slate-800'
          }`}>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {tx('Test rejimi bannerni boshqarish', 'Управление баннером тестового режима', 'Test mode banner control')}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {siteSettings.maintenance_mode
                    ? tx('Banner sayt tepasida ko\'rinib turibdi. Uni o\'chirish uchun tugmani bosing.', 'Баннер виден вверху сайта. Нажмите, чтобы выключить его.', 'The banner is visible at the top. Click to turn it off.')
                    : tx('Test rejimi banneri o\'chirilgan. Yoqish uchun tugmani bosing.', 'Баннер тестового режима выключен. Нажмите, чтобы включить.', 'The test mode banner is off. Click to turn it on.')}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={maintenanceSaving}
              onClick={handleToggleMaintenance}
              className={`shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold transition disabled:opacity-60 ${
                siteSettings.maintenance_mode
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-slate-900 hover:bg-black text-white dark:bg-slate-700'
              }`}
            >
              {maintenanceSaving
                ? tx('Saqlanmoqda...', 'Сохранение...', 'Saving...')
                : siteSettings.maintenance_mode
                  ? tx("Banner o'chirish", 'Выключить баннер', 'Turn off banner')
                  : tx('Banner yoqish', 'Включить баннер', 'Turn on banner')}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: USERS */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">Foydalanuvchilar Ro'yxati</h3>
            <div className="relative w-full sm:w-64">
              <input
                type="text"
                placeholder="Ism, login, telefon..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Foydalanuvchi</th>
                  <th className="py-3 px-4">Telefon</th>
                  <th className="py-3 px-4">Toifa</th>
                  <th className="py-3 px-4">Tarif</th>
                  <th className="py-3 px-4">Holat</th>
                  <th className="py-3 px-4 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {usersList
                  .filter(u => u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
                               u.first_name.toLowerCase().includes(userSearch.toLowerCase()))
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{u.first_name} {u.last_name} (@{u.username})</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{u.phone_number || "—"}</td>
                      <td className="py-3 px-4">{u.profile?.driving_category || "B"}</td>
                      <td className="py-3 px-4 font-bold text-amber-600">{u.current_tariff?.code || "FREE"}</td>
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
                          {can('can_edit_users') && (!u.is_active ? <button
                            onClick={() => handleUserAction(u.id, 'approve_user')}
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            {tx('Qabul qilish', 'Принять', 'Approve')}
                          </button> : <button
                            onClick={() => handleUserAction(u.id, 'toggle_block')}
                            className="px-2.5 py-1 text-[11px] font-bold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {u.profile?.is_blocked ? "Blokdan chiqarish" : "Bloklash"}
                          </button>)}
                          {can('can_edit_users') && <button
                            onClick={() => handleDeleteUser(u)}
                            title={tx("Foydalanuvchini o'chirish", 'Удалить пользователя', 'Delete user')}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SHABLON VA ARALASH TESTLAR */}
      {activeTab === 'tests' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-8">
          {/* Tests header */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{tx('Shablon va Aralash Testlar Boshqaruvi', 'Управление шаблонными и смешанными тестами', 'Template and mixed test management')}</h3>
              <p className="text-xs text-slate-500">Mavjud testlar, ularning davomiyligi va savollar bazasi</p>
            </div>
            <div className="flex gap-2">
              {can('can_manage_tests') && <button
                onClick={() => handleDownloadTemplate('mixed_tests')}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Test shabloni</span>
              </button>}
              {can('can_manage_tests') && <button
                onClick={() => { setImportType('tests'); setImportFile(null); setImportResult(null); setShowImportModal(true); }}
                className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Test import</span>
              </button>}
              {can('can_manage_tests') && <button
                onClick={() => { resetTestForm(); setShowCreateTestModal(true); }}
                className="px-3.5 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Yangi test yaratish</span>
              </button>}
              {can('can_manage_tests') && <button
                onClick={() => { resetQuestionForm(); setShowAddQuestionModal(true); }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Yangi savol qo'shish</span>
              </button>}
            </div>
          </div>

          {/* Tests Table */}
          <div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white mb-3">{tx("Testlar Ro'yxati", 'Список тестов', 'Test list')} ({testsList.length})</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Test Nomi</th>
                    <th className="py-3 px-4">Turi</th>
                    <th className="py-3 px-4">Kategoriya</th>
                    <th className="py-3 px-4">Savollar</th>
                    <th className="py-3 px-4">Vaqt</th>
                    <th className="py-3 px-4">Tarif</th>
                    <th className="py-3 px-4 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {testsList.map((test) => (
                    <tr key={test.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                        <button
                          type="button"
                          onClick={() => openTestDetail(test)}
                          title="Savollarni ko'rish"
                          className="text-left hover:text-brand-600 dark:hover:text-brand-400 hover:underline transition"
                        >
                          {test.title_uz}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          test.test_type === 'TEMPLATE' ? 'bg-blue-50 text-brand-700' : 'bg-indigo-50 text-indigo-700'
                        }`}>
                          {test.test_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{test.category_name || "Umumiy"}</td>
                      <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">{test.actual_question_count || test.question_count} ta</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{test.duration_minutes} daqiqa</td>
                      <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">{test.tariff_restriction}</span></td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        {can('can_manage_tests') && <button
                          onClick={() => { resetQuestionForm(); setSelectedTestForQuestions(test); setNewQuestionForm((previous) => ({ ...previous, category: test.category ? String(test.category) : '' })); setShowAddQuestionModal(true); }}
                          title="Ushbu testga savol qo'shish"
                          className="px-2 py-1 text-[11px] font-bold text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          + Savol
                        </button>}
                        {can('can_manage_tests') && <button
                          onClick={() => openTestEditor(test)}
                          title="Testni tahrirlash"
                          className="p-1 text-slate-400 hover:text-brand-600 rounded"
                        >
                          <Edit className="w-4 h-4" />
                        </button>}
                        {can('can_delete_tests') && <button
                          onClick={() => handleDeleteTest(test.id)}
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Questions Bank Table */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">Savollar Bazasi ({questionsList.length} ta savol)</h4>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-4">Rasm</th>
                    <th className="py-2.5 px-4">Savol matni</th>
                    <th className="py-2.5 px-4">Kategoriya</th>
                    <th className="py-2.5 px-4">Variantlar</th>
                    <th className="py-2.5 px-4 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {questionsList.map((q) => (
                    <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                      <td className="py-2.5 px-4">
                        {q.image ? (
                          <img loading="lazy" decoding="async" src={q.image} alt="" className="w-10 h-10 object-cover rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                            <ImageIcon className="w-4 h-4 opacity-40" />
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200 max-w-md truncate">{q.text_uz}</td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">{q.category_name}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-semibold">{q.options?.length || 4} ta</td>
                      <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => setQuestionPreview(q)}
                          title="Savol qanday ko'rinishini ko'rish"
                          className="p-1 text-slate-400 hover:text-brand-600 transition"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {can('can_manage_tests') && <button
                          onClick={() => openQuestionEditor(q)}
                          title="Savolni tahrirlash"
                          className="p-1 text-slate-400 hover:text-emerald-600 transition"
                        >
                          <Edit className="w-4 h-4" />
                        </button>}
                        {can('can_delete_tests') && <button
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="p-1 text-slate-400 hover:text-red-600 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: VIDEO DARSLIKLAR */}
      {activeTab === 'lessons' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{tx('Video Darsliklar Boshqaruvi', 'Управление видеоуроками', 'Video lesson management')}</h3>
              <p className="text-xs text-slate-500">Mavjud nazariy video darslar ro'yxati</p>
            </div>
            {can('can_manage_lessons') && <button
              onClick={() => setShowCreateLessonModal(true)}
              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1.5 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Yangi darslik qo'shish</span>
            </button>}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Tartib</th>
                  <th className="py-3 px-4">Darslik Nomi</th>
                  <th className="py-3 px-4">Kategoriya</th>
                  <th className="py-3 px-4">Davomiyligi</th>
                  <th className="py-3 px-4">Video Havolasi</th>
                  <th className="py-3 px-4 text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lessonsList.map((lesson) => (
                  <tr key={lesson.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4 font-bold text-slate-400">#{lesson.order}</td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{lesson.title_uz}</td>
                    <td className="py-3 px-4 text-purple-600 dark:text-purple-400 font-semibold">{lesson.category}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{lesson.duration_minutes} daqiqa</td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{lesson.video_url}</td>
                    <td className="py-3 px-4 text-right">
                      {can('can_manage_lessons') && <button
                        onClick={() => openLessonEditor(lesson)}
                        title="Darslikni tahrirlash"
                        className="p-1 text-slate-400 hover:text-purple-600 rounded mr-1"
                      >
                        <Edit className="w-4 h-4" />
                      </button>}
                      {can('can_manage_lessons') && <button
                        onClick={() => handleDeleteLesson(lesson.id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: YO'L BELGILARI */}
      {activeTab === 'signs' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{tx("Yo'l Belgilari Boshqaruvi", 'Управление дорожными знаками', 'Road sign management')}</h3>
              <p className="text-xs text-slate-500">Katalogdagi barcha rasmiy yo'l belgilari ({signsList.length} ta)</p>
            </div>
            <div className="flex gap-2">
              {can('can_manage_road_signs') && <button
                onClick={openCreateSign}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Yangi belgi qo'shish</span>
              </button>}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Rasm</th>
                  <th className="py-3 px-4">Raqami</th>
                  <th className="py-3 px-4">Nomi</th>
                  <th className="py-3 px-4">Kategoriya</th>
                  <th className="py-3 px-4">Vazifasi</th>
                  <th className="py-3 px-4 text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {signsList.map((sign) => (
                  <tr key={sign.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4">
                      <div className="w-10 h-10 bg-slate-50 rounded-lg p-1 flex items-center justify-center border border-slate-200">
                        {(sign.image_url || sign.sign_image) ? <img loading="lazy" decoding="async" src={httpsUrl(sign.image_url || sign.sign_image)} alt="" className="max-h-full max-w-full object-contain" /> : <ShieldCheck className="w-6 h-6 text-slate-400" />}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">{sign.sign_number}</td>
                    <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">{sign.name_uz}</td>
                    <td className="py-3 px-4"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">{sign.category}</span></td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">{sign.purpose_uz || sign.description_uz}</td>
                    <td className="py-3 px-4 text-right">
                      {can('can_manage_road_signs') && <button
                        onClick={() => openSignEditor(sign)}
                        title="Yo'l belgisini tahrirlash"
                        className="p-1 text-slate-400 hover:text-emerald-600 rounded mr-1"
                      >
                        <Edit className="w-4 h-4" />
                      </button>}
                      {can('can_manage_road_signs') && <button
                        onClick={() => handleDeleteSign(sign.id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AMALIY VIDEOLAR */}
      {activeTab === 'practical' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{tx('Amaliy Boshqaruv Videolari', 'Видео практического вождения', 'Practical driving videos')}</h3>
              <p className="text-xs text-slate-500">Avtodrom va shahar mashqlari videolari ({practicalList.length} ta)</p>
            </div>
            <div className="flex gap-2">
              {can('can_manage_videos') && <button
                onClick={() => handleDownloadTemplate('practical_videos')}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl flex items-center space-x-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel shabloni</span>
              </button>}
              {can('can_manage_videos') && <button
                onClick={() => { setImportType('practical_videos'); setShowImportModal(true); }}
                className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Excel import</span>
              </button>}
              {can('can_manage_videos') && <button
                onClick={() => setShowCreatePracticalModal(true)}
                className="px-3 py-2 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Video qo'shish</span>
              </button>}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Video Nomi</th>
                  <th className="py-3 px-4">Kategoriya</th>
                  <th className="py-3 px-4">Toifa</th>
                  <th className="py-3 px-4">Davomiyligi</th>
                  <th className="py-3 px-4">Video URL</th>
                  <th className="py-3 px-4 text-right">Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {practicalList.map((vid) => (
                  <tr key={vid.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{vid.title_uz}</td>
                    <td className="py-3 px-4 text-amber-600 dark:text-amber-400 font-semibold">{vid.category}</td>
                    <td className="py-3 px-4 font-bold">{vid.license_category}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{vid.duration_minutes} daqiqa</td>
                    <td className="py-3 px-4 text-slate-500 max-w-xs truncate">{vid.video_url}</td>
                    <td className="py-3 px-4 text-right">
                      {can('can_manage_videos') && <button
                        onClick={() => openPracticalEditor(vid)}
                        title="Videoni tahrirlash"
                        className="p-1 text-slate-400 hover:text-brand-600 rounded mr-1"
                      >
                        <Edit className="w-4 h-4" />
                      </button>}
                      {can('can_manage_videos') && <button
                        onClick={() => handleDeletePractical(vid.id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: DAVOMAT */}
      {activeTab === 'attendance' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-6">
          <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">O'quvchilar Davomati va Seanslar Jurnali</h3>
              <p className="text-xs text-slate-500">Tizimga kirish-chiqish vaqtlari, o'rganish daqiqalari va faollik</p>
            </div>
            <button
              onClick={() => loadTabData('attendance')}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl"
            >
              Yangilash
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-400 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">O'quvchi</th>
                  <th className="py-3 px-4">Sana</th>
                  <th className="py-3 px-4">Kirgan vaqti</th>
                  <th className="py-3 px-4">O'quv davomiyligi</th>
                  <th className="py-3 px-4">Darslar</th>
                  <th className="py-3 px-4">Testlar</th>
                  <th className="py-3 px-4">Holat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendanceLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{log.full_name || log.username}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{log.session_date}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">{new Date(log.login_time).toLocaleTimeString()}</td>
                    <td className="py-3 px-4 font-extrabold text-slate-800 dark:text-slate-200">
                      {Math.floor(log.study_duration_seconds / 60)} daqiqa
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.lessons_viewed_count || 0}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{log.tests_taken_count || 0}</td>
                    <td className="py-3 px-4">
                      {log.is_active_session ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">Jonli</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">Tugallangan</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: SUPPORT CHAT */}
      {activeTab === 'support' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                {tx("Foydalanuvchilar bilan chat", 'Чат с пользователями', 'Chat with users')}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {tx("O'quvchilar yozgan murojaatlar va admin javoblari", 'Обращения учеников и ответы администратора', 'Student requests and admin replies')}
              </p>
            </div>
            <button
              onClick={() => loadTabData('support')}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl"
            >
              {tx('Yangilash', 'Обновить', 'Refresh')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Conversations list */}
            <div className="md:col-span-1 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[560px]">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {tx('Murojaatlar', 'Обращения', 'Requests')} ({ticketsList.length})
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {ticketsList.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {tx("Hozircha murojaat yo'q.", 'Пока обращений нет.', 'No requests yet.')}
                  </div>
                ) : ticketsList.map((ticket) => {
                  const isActive = selectedSupportTicket?.id === ticket.id;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => openSupportTicket(ticket)}
                      className={`w-full text-left p-3 transition ${
                        isActive
                          ? 'bg-brand-50/70 dark:bg-brand-950/30 border-l-4 border-brand-600'
                          : 'border-l-4 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {renderSupportAvatar(ticket, 'w-9 h-9')}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {supportFullName(ticket)}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">@{ticket.username}</p>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${supportStatusClass(ticket.status)}`}>
                          {ticket.status}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                        {ticket.subject}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">{ticket.message}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conversation */}
            <div className="md:col-span-2 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[560px]">
              {selectedSupportTicket ? (
                <>
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center gap-3">
                    {renderSupportAvatar(selectedSupportTicket, 'w-11 h-11')}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {supportFullName(selectedSupportTicket)}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        @{selectedSupportTicket.username} · #{selectedSupportTicket.id}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${supportStatusClass(selectedSupportTicket.status)}`}>
                      {selectedSupportTicket.status}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
                    <div className="max-w-[85%] mr-auto rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {tx('Murojaat', 'Обращение', 'Request')} · {selectedSupportTicket.subject}
                      </p>
                      <p className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {selectedSupportTicket.message}
                      </p>
                      <p className="text-[9px] text-slate-400 text-right">
                        {new Date(selectedSupportTicket.created_at).toLocaleString()}
                      </p>
                    </div>

                    {selectedSupportTicket.replies?.map((reply: any) => (
                      <div
                        key={reply.id}
                        className={`max-w-[85%] rounded-2xl p-3 space-y-1.5 border ${
                          reply.is_admin_reply
                            ? 'ml-auto rounded-tr-sm border-brand-200 bg-brand-50 text-brand-950 dark:border-brand-900 dark:bg-brand-950/40 dark:text-brand-100'
                            : 'mr-auto rounded-tl-sm border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                        }`}
                      >
                        <p className="text-[10px] font-bold opacity-70">
                          {reply.is_admin_reply
                            ? tx('Admin', 'Администратор', 'Admin')
                            : supportFullName(reply)}
                        </p>
                        <p className="text-xs whitespace-pre-wrap leading-relaxed">{reply.message}</p>
                        <p className="text-[9px] opacity-50 text-right">
                          {new Date(reply.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-end gap-2">
                    <textarea
                      rows={1}
                      value={supportReplyText}
                      onChange={(e) => setSupportReplyText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendSupportReply();
                        }
                      }}
                      placeholder={tx('Javob yozing...', 'Напишите ответ...', 'Write a reply...')}
                      className="flex-1 resize-none px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                    <button
                      type="button"
                      onClick={handleSendSupportReply}
                      disabled={!supportReplyText.trim() || supportSending}
                      className="p-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-sm transition disabled:opacity-50"
                      title={tx('Yuborish', 'Отправить', 'Send')}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
                  <MessageSquare className="w-8 h-8 opacity-40" />
                  {tx("Chatni boshlash uchun murojaatni tanlang.", 'Выберите обращение, чтобы открыть чат.', 'Select a request to open the chat.')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TEST DETAIL MODAL: questions and options of a selected test */}
      {testDetail && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-start gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-1.5">
                <h3 className="font-extrabold text-lg text-slate-900 dark:text-white leading-tight">{testDetail.title_uz}</h3>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                  <span className={`px-2 py-0.5 rounded-full ${
                    testDetail.test_type === 'TEMPLATE' ? 'bg-blue-50 text-brand-700 dark:bg-blue-950/50 dark:text-blue-300' : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                  }`}>{testDetail.test_type}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {testDetail.category_name || 'Umumiy'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {testDetail.tariff_restriction}
                  </span>
                  {testDetail.is_random_order && <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">Tasodifiy tartib</span>}
                </div>
              </div>
              <button
                onClick={() => { setTestDetail(null); setTestDetailQuestions([]); }}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase font-bold text-slate-400">Savollar</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{testDetailQuestions.length} ta</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase font-bold text-slate-400">Vaqt</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{testDetail.duration_minutes} daq</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase font-bold text-slate-400">O'tish balli</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{testDetail.passing_score_percent}%</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <p className="text-[10px] uppercase font-bold text-slate-400">Rejadagi savol</p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white">{testDetail.question_count} ta</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                Savollar va variantlar
              </h4>
              {can('can_manage_tests') && <button
                type="button"
                onClick={() => {
                  resetQuestionForm();
                  setSelectedTestForQuestions(testDetail);
                  setNewQuestionForm((previous) => ({ ...previous, category: testDetail.category ? String(testDetail.category) : '' }));
                  setShowAddQuestionModal(true);
                }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shadow flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Savol qo'shish
              </button>}
            </div>

            {testDetailLoading ? (
              <div className="py-10 text-center text-sm font-semibold text-slate-400">Yuklanmoqda...</div>
            ) : testDetailQuestions.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <BookOpen className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Bu testga hali savol qo'shilmagan.</p>
                {testDetail.test_type === 'MIXED' && (
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Aralash testda savollar bazadan tasodifiy tanlanadi. Reja bo'yicha {testDetail.question_count} ta savol olinadi.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {testDetailQuestions.map((question, index) => {
                  const options = [...(question.options || [])].sort(
                    (a: any, b: any) => (a.order ?? 0) - (b.order ?? 0)
                  );
                  const correctIndex = options.findIndex((option: any) => option.is_correct);
                  return (
                    <div key={question.id} className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 space-y-2.5">
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-brand-600 text-white text-xs font-extrabold">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{question.text_uz}</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {question.category_name} • ⏱ {question.time_limit_seconds || 60}s • {options.length} ta variant
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => setQuestionPreview(question)}
                            title="O'quvchi ko'rinishida ko'rish"
                            className="p-1 text-slate-400 hover:text-brand-600 rounded"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {can('can_manage_tests') && <button
                            onClick={() => openQuestionEditor(question)}
                            title="Savolni tahrirlash"
                            className="p-1 text-slate-400 hover:text-emerald-600 rounded"
                          >
                            <Edit className="w-4 h-4" />
                          </button>}
                        </div>
                      </div>

                      {question.image && (
                        <img loading="lazy" decoding="async"
                          src={question.image}
                          alt=""
                          className="max-h-36 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900"
                        />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {options.map((option: any, optIndex: number) => {
                          const isCorrect = optIndex === correctIndex;
                          return (
                            <div
                              key={option.id ?? optIndex}
                              className={`flex items-start gap-2 p-2 rounded-lg border text-[11px] font-medium ${
                                isCorrect
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <span className={`w-5 h-5 shrink-0 flex items-center justify-center rounded-full text-[10px] font-extrabold ${
                                isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                              }`}>
                                {['A', 'B', 'C', 'D', 'E', 'F'][optIndex] || optIndex + 1}
                              </span>
                              <span className="pt-0.5">{option.text_uz || '—'}</span>
                            </div>
                          );
                        })}
                      </div>

                      {question.explanation_uz && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-bold text-slate-600 dark:text-slate-300">Izoh:</span> {question.explanation_uz}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE TEST MODAL */}
      {showCreateTestModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{editingTest ? 'Testni tahrirlash' : 'Yangi Test Yaratish'}</h3>
            <form onSubmit={handleCreateTest} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Test Nomi</label>
                <input
                  type="text"
                  required
                  value={newTestForm.title_uz}
                  onChange={(e) => setNewTestForm({ ...newTestForm, title_uz: e.target.value })}
                  placeholder="Masalan: B toifasi 3-shablon test"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Test Turi</label>
                  <select
                    value={newTestForm.test_type}
                    onChange={(e) => setNewTestForm({ ...newTestForm, test_type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="TEMPLATE">Shablon test</option>
                    <option value="MIXED">Aralash test</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Kategoriya</label>
                  <select
                    value={newTestForm.category}
                    onChange={(e) => setNewTestForm({ ...newTestForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="">(Umumiy)</option>
                    {categoriesList.map(c => <option key={c.id} value={c.id}>{c.name_uz}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Savollar soni</label>
                  <input
                    type="number"
                    value={newTestForm.question_count}
                    onChange={(e) => setNewTestForm({ ...newTestForm, question_count: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Vaqt (daqiqa)</label>
                  <input
                    type="number"
                    value={newTestForm.duration_minutes}
                    onChange={(e) => setNewTestForm({ ...newTestForm, duration_minutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Tarif</label>
                  <select
                    value={newTestForm.tariff_restriction}
                    onChange={(e) => setNewTestForm({ ...newTestForm, tariff_restriction: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="ALL">Barchasi (Free)</option>
                    <option value="COMFORT">Comfort</option>
                    <option value="COMFORT_PLUS">Comfort+</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow">
                  {editingTest ? 'Saqlash' : 'Yaratish'}
                </button>
                <button type="button" onClick={() => { resetTestForm(); setShowCreateTestModal(false); }} className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition">
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD QUESTION MODAL */}
      {showAddQuestionModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                {editingQuestion
                  ? tx('Savolni tahrirlash', 'Редактирование вопроса', 'Edit question')
                  : selectedTestForQuestions
                    ? `${tx("Savol qo'shish", 'Добавить вопрос', 'Add question')}: "${selectedTestForQuestions.title_uz}"`
                    : tx('Yangi savol qo\'shish', 'Добавить новый вопрос', 'Add new question')}
              </h3>
              <button
                onClick={closeQuestionModal}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddQuestion} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Qaysi testga qo‘shiladi?</label>
                <select
                  required
                  value={selectedTestForQuestions?.id ? String(selectedTestForQuestions.id) : ''}
                  onChange={(e) => {
                    const selectedTest = testsList.find((test) => String(test.id) === e.target.value) || null;
                    setSelectedTestForQuestions(selectedTest);
                    if (selectedTest?.category) {
                      setNewQuestionForm((previous) => ({ ...previous, category: String(selectedTest.category) }));
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">Testni tanlang</option>
                  {testsList.map((test) => <option key={test.id} value={test.id}>{test.title_uz}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Kategoriya</label>
                <select
                  value={newQuestionForm.category}
                  onChange={(e) => setNewQuestionForm({ ...newQuestionForm, category: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                >
                  {categoriesList.map(c => <option key={c.id} value={c.id} className="dark:bg-slate-800 dark:text-white">{c.name_uz}</option>)}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Savol matni</label>
                <textarea
                  rows={2}
                  required
                  value={newQuestionForm.text_uz}
                  onChange={(e) => setNewQuestionForm({ ...newQuestionForm, text_uz: e.target.value })}
                  placeholder="Savol matnini kiriting..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Question Image Upload (File selector + Preview) */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200">
                  Savol rasmi (fayldan yuklash - ixtiyoriy)
                </label>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setQuestionImageFile(file);
                      if (file) {
                        setQuestionImagePreview(URL.createObjectURL(file));
                      } else {
                        setQuestionImagePreview(null);
                      }
                    }}
                    className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 dark:file:bg-slate-700 dark:file:text-emerald-400 cursor-pointer"
                  />
                  {questionImagePreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuestionImageFile(null);
                        if (questionImagePreview && questionImagePreview.startsWith('blob:')) {
                          URL.revokeObjectURL(questionImagePreview);
                        }
                        setQuestionImagePreview(null);
                      }}
                      className="px-2.5 py-1 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg whitespace-nowrap font-medium"
                    >
                      Rasmni bekor qilish
                    </button>
                  )}
                </div>

                {questionImagePreview && (
                  <div className="mt-2 p-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 inline-block">
                    <p className="text-[10px] text-slate-400 mb-1 font-semibold">Tanlangan rasm ko'rinishi:</p>
                    <img loading="lazy" decoding="async"
                      src={questionImagePreview}
                      alt="Savol rasmi preview"
                      className="max-h-40 max-w-full object-contain rounded-lg shadow-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">A varianti</label>
                  <input
                    type="text"
                    required
                    value={newQuestionForm.opt_a}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, opt_a: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">B varianti</label>
                  <input
                    type="text"
                    required
                    value={newQuestionForm.opt_b}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, opt_b: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">C varianti</label>
                  <input
                    type="text"
                    value={newQuestionForm.opt_c}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, opt_c: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">D varianti</label>
                  <input
                    type="text"
                    value={newQuestionForm.opt_d}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, opt_d: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">To'g'ri javob</label>
                  <select
                    value={newQuestionForm.correct_opt}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, correct_opt: e.target.value })}
                    className="w-full px-3 py-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 font-bold rounded-xl"
                  >
                    <option value="A">A varianti to'g'ri</option>
                    <option value="B">B varianti to'g'ri</option>
                    <option value="C">C varianti to'g'ri</option>
                    <option value="D">D varianti to'g'ri</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Vaqt limiti (soniya)</label>
                  <input
                    type="number"
                    value={newQuestionForm.time_limit_seconds}
                    onChange={(e) => setNewQuestionForm({ ...newQuestionForm, time_limit_seconds: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Qoidaga oid izoh</label>
                <textarea
                  rows={2}
                  value={newQuestionForm.explanation_uz}
                  onChange={(e) => setNewQuestionForm({ ...newQuestionForm, explanation_uz: e.target.value })}
                  placeholder="YHQ moddasi yoki izohi..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow">
                  {editingQuestion ? tx('Savolni yangilash', 'Обновить вопрос', 'Update question') : tx('Savolni saqlash', 'Сохранить вопрос', 'Save question')}
                </button>
                <button
                  type="button"
                  onClick={closeQuestionModal}
                  className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition"
                >
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUESTION PREVIEW MODAL (admin view) */}
      {questionPreview && (() => {
        const options = [...(questionPreview.options || [])].sort(
          (a: any, b: any) => (a.order ?? 0) - (b.order ?? 0)
        );
        const correctIndex = options.findIndex((option: any) => option.is_correct);
        return (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {tx("Savol ko'rinishi (o'quvchi uchun)", 'Вид вопроса (для ученика)', 'Question preview (student view)')}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {questionPreview.category_name || tx('Umumiy', 'Общая', 'General')}
                    {questionPreview.test ? ` • ${tx('Test', 'Тест', 'Test')} #${questionPreview.test}` : ''}
                    {` • ⏱ ${questionPreview.time_limit_seconds || 60}s`}
                  </p>
                </div>
                <button
                  onClick={() => setQuestionPreview(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {questionPreview.image && (
                <img loading="lazy" decoding="async"
                  src={questionPreview.image}
                  alt="Savol rasmi"
                  className="max-h-60 w-full object-contain rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              )}

              <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                {questionPreview.text_uz}
              </p>

              <div className="space-y-2">
                {options.map((option: any, idx: number) => {
                  const isCorrect = idx === correctIndex;
                  return (
                    <div
                      key={option.id ?? idx}
                      className={`flex items-start gap-3 p-3 rounded-xl border text-xs font-medium ${
                        isCorrect
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className={`w-6 h-6 shrink-0 flex items-center justify-center rounded-full text-[11px] font-extrabold ${
                        isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {['A', 'B', 'C', 'D', 'E', 'F'][idx] || idx + 1}
                      </span>
                      <span className="pt-0.5">{option.text_uz}</span>
                      {isCorrect && <CheckCircle2 className="w-4 h-4 ml-auto shrink-0 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                  );
                })}
              </div>

              {questionPreview.explanation_uz && (
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-500 mb-1">
                    {tx('Izoh', 'Пояснение', 'Explanation')}
                  </p>
                  <p className="text-xs text-blue-900 dark:text-blue-200">{questionPreview.explanation_uz}</p>
                </div>
              )}

              <div className="flex gap-2 pt-1">
                {can('can_manage_tests') && <button
                  type="button"
                  onClick={() => { const q = questionPreview; setQuestionPreview(null); openQuestionEditor(q); }}
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow"
                >
                  {tx('Tahrirlash', 'Редактировать', 'Edit')}
                </button>}
                <button
                  type="button"
                  onClick={() => setQuestionPreview(null)}
                  className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition"
                >
                  {tx('Yopish', 'Закрыть', 'Close')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* CREATE LESSON MODAL */}
      {showCreateLessonModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{editingLesson ? 'Darslikni tahrirlash' : "Yangi Video Darslik Qo'shish"}</h3>
            <form onSubmit={handleCreateLesson} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Darslik Nomi</label>
                <input
                  type="text"
                  required
                  value={lessonForm.title_uz}
                  onChange={(e) => setLessonForm({ ...lessonForm, title_uz: e.target.value })}
                  placeholder="Masalan: 4-Dars: O'zib o'tish qoidalari"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Kategoriya</label>
                <input
                  type="text"
                  required
                  value={lessonForm.category}
                  onChange={(e) => setLessonForm({ ...lessonForm, category: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Video Havolasi (YouTube / MP4) — ixtiyoriy</label>
                <input
                  type="url"
                  value={lessonForm.video_url}
                  onChange={(e) => setLessonForm({ ...lessonForm, video_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500"
                />
                <div className="mt-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Yoki video fayl yuklang (MP4, WebM)</label>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setLessonVideoFile(e.target.files?.[0] || null)}
                    className="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-purple-100 file:px-3 file:py-1.5 file:text-purple-700 file:font-bold"
                  />
                  {lessonVideoFile && <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{lessonVideoFile.name}</p>}
                  {!lessonVideoFile && editingLesson?.video_file && (
                    <a href={editingLesson.video_file} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-purple-600 font-semibold underline">
                      Mavjud video fayl
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Davomiyligi (daqiqa)</label>
                  <input
                    type="number"
                    value={lessonForm.duration_minutes}
                    onChange={(e) => setLessonForm({ ...lessonForm, duration_minutes: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Tartib raqami</label>
                  <input
                    type="number"
                    value={lessonForm.order}
                    onChange={(e) => setLessonForm({ ...lessonForm, order: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Muqova rasmi — ixtiyoriy</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLessonCoverFile(e.target.files?.[0] || null)}
                  className="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-purple-100 file:px-3 file:py-1.5 file:text-purple-700 file:font-bold"
                />
                {lessonCoverFile && <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{lessonCoverFile.name}</p>}
                {!lessonCoverFile && editingLesson?.cover_image && (
                  <a href={editingLesson.cover_image} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-purple-600 font-semibold underline">
                    Mavjud muqova
                  </a>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Qisqacha tavsif</label>
                <textarea
                  rows={3}
                  value={lessonForm.description_uz}
                  onChange={(e) => setLessonForm({ ...lessonForm, description_uz: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow">
                  {editingLesson ? 'Saqlash' : 'Darslikni saqlash'}
                </button>
                <button type="button" onClick={() => { setEditingLesson(null); setShowCreateLessonModal(false); setLessonVideoFile(null); setLessonCoverFile(null); }} className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition">
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE ROAD SIGN MODAL */}
      {showCreateSignModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{editingSign ? "Yo'l belgisini tahrirlash" : "Yangi Yo'l Belgisi Qo'shish"}</h3>
            <form onSubmit={handleCreateSign} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Belgi Raqami</label>
                  <input
                    type="text"
                    required
                    placeholder="Masalan: 3.28"
                    value={signForm.sign_number}
                    onChange={(e) => setSignForm({ ...signForm, sign_number: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Kategoriya</label>
                  <select
                    value={signForm.category}
                    onChange={(e) => setSignForm({ ...signForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="WARNING">Ogohlantiruvchi</option>
                    <option value="PRIORITY">Imtiyoz</option>
                    <option value="PROHIBITORY">Taqiqlovchi</option>
                    <option value="MANDATORY">Buyuruvchi</option>
                    <option value="INFORMATION">Axborot-ishora</option>
                    <option value="SERVICE">Servis</option>
                    <option value="ADDITIONAL">Qo'shimcha (lavha)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Belgi Nomi</label>
                <input
                  type="text"
                  required
                  value={signForm.name_uz}
                  onChange={(e) => setSignForm({ ...signForm, name_uz: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Rasm Havolasi (URL) — ixtiyoriy</label>
                <input
                  type="text"
                  placeholder="https://upload.wikimedia.org/...svg.png"
                  value={signForm.image_url}
                  onChange={(e) => setSignForm({ ...signForm, image_url: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
                <div className="mt-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Yoki rasm faylini yuklang (PNG, JPG, SVG)</label>
                  <input
                    type="file"
                    accept="image/*,.svg"
                    onChange={(e) => setSignImageFile(e.target.files?.[0] || null)}
                    className="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-1.5 file:text-emerald-700 file:font-bold"
                  />
                  {signImageFile && <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{signImageFile.name}</p>}
                  {!signImageFile && editingSign?.sign_image && (
                    <a href={httpsUrl(editingSign.sign_image)} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-emerald-600 font-semibold underline">
                      Mavjud rasm
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Belgining vazifasi</label>
                <textarea
                  rows={2}
                  value={signForm.purpose_uz}
                  onChange={(e) => setSignForm({ ...signForm, purpose_uz: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={signForm.is_active}
                  onChange={(e) => setSignForm({ ...signForm, is_active: e.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
                Faol (saytda ko‘rinadi)
              </label>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow">
                  {editingSign ? 'Saqlash' : 'Belgini saqlash'}
                </button>
                <button type="button" onClick={() => { setEditingSign(null); setShowCreateSignModal(false); setSignImageFile(null); }} className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition">
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE PRACTICAL VIDEO MODAL */}
      {showCreatePracticalModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{editingPractical ? 'Amaliy videoni tahrirlash' : 'Yangi Amaliy Boshqaruv Videosi'}</h3>
            <form onSubmit={handleCreatePractical} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Video Nomi</label>
                <input
                  type="text"
                  required
                  value={practicalForm.title_uz}
                  onChange={(e) => setPracticalForm({ ...practicalForm, title_uz: e.target.value })}
                  placeholder="Masalan: Qaytilib olish va burilish usuli"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Kategoriya</label>
                  <input
                    type="text"
                    required
                    value={practicalForm.category}
                    onChange={(e) => setPracticalForm({ ...practicalForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Haydovchilik Toifasi</label>
                  <select
                    value={practicalForm.license_category}
                    onChange={(e) => setPracticalForm({ ...practicalForm, license_category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="B">B - Yengil</option>
                    <option value="C">C - Yuk</option>
                    <option value="D">D - Avtobus</option>
                    <option value="A">A - Moto</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Video Havolasi (URL) — ixtiyoriy</label>
                <input
                  type="url"
                  value={practicalForm.video_url}
                  onChange={(e) => setPracticalForm({ ...practicalForm, video_url: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500"
                />
                <div className="mt-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Yoki video fayl yuklang (MP4, WebM)</label>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setPracticalVideoFile(e.target.files?.[0] || null)}
                    className="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-amber-100 file:px-3 file:py-1.5 file:text-amber-700 file:font-bold"
                  />
                  {practicalVideoFile && <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{practicalVideoFile.name}</p>}
                  {!practicalVideoFile && editingPractical?.video_file && (
                    <a href={editingPractical.video_file} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-amber-600 font-semibold underline">
                      Mavjud video fayl
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Muqova Rasmi (Thumbnail URL) — ixtiyoriy</label>
                <input
                  type="url"
                  value={practicalForm.thumbnail_url}
                  onChange={(e) => setPracticalForm({ ...practicalForm, thumbnail_url: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500"
                />
                <div className="mt-2 p-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  <label className="block font-semibold mb-1 text-slate-600 dark:text-slate-300">Yoki muqova faylini yuklang</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPracticalThumbFile(e.target.files?.[0] || null)}
                    className="block w-full text-[11px] text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-amber-100 file:px-3 file:py-1.5 file:text-amber-700 file:font-bold"
                  />
                  {practicalThumbFile && <p className="mt-1 text-[11px] text-emerald-600 font-semibold">{practicalThumbFile.name}</p>}
                  {!practicalThumbFile && editingPractical?.thumbnail && (
                    <a href={editingPractical.thumbnail} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] text-amber-600 font-semibold underline">
                      Mavjud muqova
                    </a>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-200">Tavsif</label>
                <textarea
                  rows={2}
                  value={practicalForm.description}
                  onChange={(e) => setPracticalForm({ ...practicalForm, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow">
                  {editingPractical ? 'Saqlash' : 'Videoni saqlash'}
                </button>
                <button type="button" onClick={() => { setEditingPractical(null); setShowCreatePracticalModal(false); setPracticalVideoFile(null); setPracticalThumbFile(null); }} className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl transition">
                  Bekor qilish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXCEL IMPORT MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                Excel XLSX orqali {importType === 'questions' ? "Savollarni" : importType === 'tests' ? "Testlarni" : "Videolarni"} import qilish
              </h3>
              <button onClick={() => setShowImportModal(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Fayl yuklashdan oldin rasmiy shablondan foydalaning. Tizim avval xatolarni tekshiradi (Preview), so'ngra bazaga saqlaydi.
            </p>

            {importType === 'questions' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">Savollarni qaysi testga qo‘shish?</label>
                <select
                  value={importTestId}
                  onChange={(e) => setImportTestId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl"
                >
                  <option value="">Test tanlanmagan (umumiy baza)</option>
                  {testsList.map((test) => <option key={test.id} value={test.id}>{test.title_uz}</option>)}
                </select>
              </div>
            )}

            <div className="p-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-2xl text-center space-y-2">
              <Upload className="w-8 h-8 text-slate-400 mx-auto" />
              <input
                type="file"
                accept=".xlsx, .xls"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 dark:text-slate-400"
              />
            </div>

            {/* Import Results & Errors */}
            {importResult && (
              <div className={`p-4 rounded-2xl border text-xs space-y-2 ${
                importResult.success ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200' : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
              }`}>
                <p className="font-bold">{importResult.message || (importResult.success ? "Tekshiruv muvaffaqiyatli!" : "Xatoliklar aniqlandi:")}</p>
                {importResult.errors?.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 text-[11px] max-h-40 overflow-y-auto">
                    {importResult.errors.map((err: string, idx: number) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleExcelImport(true)}
                disabled={!importFile || importing}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition"
              >
                1. Avval tekshirish (Preview)
              </button>
              <button
                type="button"
                onClick={() => handleExcelImport(false)}
                disabled={!importFile || importing}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow transition"
              >
                2. Bazaga import qilish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPLY TO TICKET MODAL */}
      {replyTicketModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-800">
            <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
              Murojaatga javob berish #{replyTicketModal.id}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
              <strong className="block text-slate-900 dark:text-white mb-1">O'quvchi ({replyTicketModal.username}):</strong>
              {replyTicketModal.message}
            </p>

            <textarea
              rows={4}
              placeholder="Admin javob matnini yozing..."
              value={ticketReplyText}
              onChange={(e) => setTicketReplyText(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-brand-500"
            />

            <div className="flex gap-2">
              <button
                onClick={handleReplyTicket}
                disabled={!ticketReplyText.trim()}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow"
              >
                Javobni yuborish
              </button>
              <button
                onClick={() => setReplyTicketModal(null)}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition"
              >
                Yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
