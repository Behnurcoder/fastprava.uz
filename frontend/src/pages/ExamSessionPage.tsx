import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  Clock, AlertCircle, CheckCircle2, XCircle, ArrowRight, ArrowLeft,
  Award, HelpCircle, AlertTriangle, RotateCcw, Bookmark, Globe, Moon,
  FileText, Layers, Lightbulb, ChevronDown
} from 'lucide-react';

export const ExamSessionPage: React.FC = () => {
  const { testId } = useParams<{ testId: string }>();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { toggleTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Exam session state
  const [attemptId, setAttemptId] = useState<number | null>(null);
  const [testTitle, setTestTitle] = useState<string>('');
  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Timer
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const timerRef = useRef<any>(null);

  // Local answers cache: questionId -> { selectedOptionId, isVerified, isCorrect, correctOptionId, explanation }
  const [answersState, setAnswersState] = useState<{ [qId: number]: any }>({});
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [markedForLater, setMarkedForLater] = useState(false);

  // Finished state
  const [isFinished, setIsFinished] = useState(false);
  const [finishResult, setFinishResult] = useState<any>(null);

  // Start exam on load
  useEffect(() => {
    startExam();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [testId]);

  const startExam = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post(`/tests/exam/${testId}/start/`);
      setAttemptId(res.data.attempt_id);
      setTestTitle(language === 'ru' ? res.data.test_title_ru : language === 'en' ? res.data.test_title_en : res.data.test_title);
      setQuestions(res.data.questions);
      setDurationMinutes(res.data.duration_minutes || Math.ceil((res.data.duration_seconds || 1200) / 60));
      setTimeLeft(res.data.duration_seconds || 1200);

      // Start countdown
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            autoFinishExam(res.data.attempt_id);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: any) {
      setError(err.response?.data?.error || t.answer_check_error);
    } finally {
      setLoading(false);
    }
  };

  const autoFinishExam = async (attId: number) => {
    try {
      const res = await apiClient.post(`/tests/exam/${testId}/finish/`, {
        attempt_id: attId,
      });
      setFinishResult(res.data);
      setIsFinished(true);
    } catch {
      // finished
    }
  };

  const currentQuestion = questions[currentIndex];
  const currentAnswer = currentQuestion ? answersState[currentQuestion.id] : null;

  const handleToggleFavorite = async (questionId: number) => {
    try {
      const res = await apiClient.post('/tests/favorites/toggle/', { question_id: questionId });
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, is_favorite: res.data.is_favorite } : q))
      );
    } catch {
      // ignore
    }
  };

  // Handle selecting option
  const handleSelectOption = (optId: number) => {
    if (currentAnswer?.isVerified) return; // cannot re-answer after verified
    setSelectedOption(optId);
  };

  // Submit and verify single question answer with backend
  const handleVerifyAnswer = async () => {
    if (!selectedOption || !currentQuestion || submittingAnswer) return;

    setSubmittingAnswer(true);
    try {
      const res = await apiClient.post(`/tests/exam/${testId}/submit_answer/`, {
        attempt_id: attemptId,
        question_id: currentQuestion.id,
        selected_option_id: selectedOption,
        time_spent_seconds: 15,
      });

      setAnswersState((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          selectedOptionId: selectedOption,
          isVerified: true,
          isCorrect: res.data.is_correct,
          correctOptionId: res.data.correct_option_id,
          explanation: res.data.explanation,
           explanation_ru: res.data.explanation_ru,
           explanation_en: res.data.explanation_en,
        },
      }));
    } catch (err: any) {
      alert(err.response?.data?.error || t.answer_check_error);
    } finally {
      setSubmittingAnswer(false);
    }
  };

  // Next Question
  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      const nextIndex = currentIndex + 1;
      setCurrentIndex(nextIndex);
      const nextQ = questions[nextIndex];
      setSelectedOption(answersState[nextQ.id]?.selectedOptionId || null);
    }
  };

  // Previous Question
  const handlePrev = () => {
    if (currentIndex > 0) {
      const prevIndex = currentIndex - 1;
      setCurrentIndex(prevIndex);
      const prevQ = questions[prevIndex];
      setSelectedOption(answersState[prevQ.id]?.selectedOptionId || null);
    }
  };

  // Manual Finish
  const handleFinish = async () => {
    if (!confirm(t.finish_confirm)) return;
    if (timerRef.current) clearInterval(timerRef.current);
    try {
      const res = await apiClient.post(`/tests/exam/${testId}/finish/`, {
        attempt_id: attemptId,
      });
      setFinishResult(res.data);
      setIsFinished(true);
    } catch (err: any) {
      alert(err.response?.data?.error || t.finish_error);
    }
  };

  // Format time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-slate-500 text-sm">
        {t.loading_screen}
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 bg-white rounded-2xl border border-red-200 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h3 className="font-extrabold text-lg text-slate-900">{t.exam_attention}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
        <button
          onClick={() => navigate('/tests')}
          className="px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl"
        >
          {t.nav_tests}
        </button>
      </div>
    );
  }

  // FINISHED RESULTS SCREEN
  if (isFinished && finishResult) {
    const passed = finishResult.passed;
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 space-y-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xl text-center space-y-6">
          <div className={`w-20 h-20 mx-auto rounded-3xl flex items-center justify-center ${
            passed ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' : 'bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400'
          }`}>
            {passed ? <Award className="w-10 h-10" /> : <XCircle className="w-10 h-10" />}
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {passed ? t.passed : t.failed}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {testTitle}
            </p>
          </div>

          {/* Results Grid */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <span className="text-slate-400 dark:text-slate-400 block text-[10px] uppercase font-bold">{t.correct_label}</span>
              <span className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">{finishResult.correct_answers}</span>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-400 block text-[10px] uppercase font-bold">{t.incorrect_label}</span>
              <span className="text-lg font-extrabold text-red-600 dark:text-red-400">{finishResult.incorrect_answers}</span>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-400 block text-[10px] uppercase font-bold">{t.result_label}</span>
              <span className="text-lg font-extrabold text-brand-600 dark:text-brand-400">{finishResult.score_percentage}%</span>
            </div>
          </div>

          {/* Detailed Question Review */}
          <div className="text-left space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <h4 className="font-bold text-xs text-slate-700 dark:text-slate-300 uppercase tracking-wider">{t.answer_analysis}</h4>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-2 text-xs">
              {finishResult.user_answers?.map((ans: any, idx: number) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border flex items-start space-x-2.5 ${
                    ans.is_correct ? 'bg-emerald-50/50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' : 'bg-red-50/50 dark:bg-red-950/40 border-red-200 dark:border-red-800'
                  }`}
                >
                  {ans.is_correct ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{idx + 1}. {language === 'ru' ? ans.question_text_ru : language === 'en' ? ans.question_text_en : ans.question_text}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {language === 'ru' ? 'Ваш ответ: ' : language === 'en' ? 'Your answer: ' : 'Sizning javobingiz: '}<span className="font-medium text-slate-700 dark:text-slate-200">{language === 'ru' ? ans.selected_option_text_ru || 'Не выбран' : language === 'en' ? ans.selected_option_text_en || 'Not selected' : ans.selected_option_text || 'Belgilanmadi'}</span>
                    </p>
                    {!ans.is_correct && ans.correct_option && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                         {language === 'ru' ? 'Правильный ответ: ' : language === 'en' ? 'Correct answer: ' : "To'g'ri javob: "}{language === 'ru' ? ans.correct_option.text_ru : language === 'en' ? ans.correct_option.text_en : ans.correct_option.text_uz}
                      </p>
                    )}
                    {ans.explanation && (
                      <p className="text-[10px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-800/80 p-2 rounded-lg border border-slate-200 dark:border-slate-700 mt-1">
                        💡 {ans.explanation}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center space-x-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t.retake}</span>
            </button>
            <button
              onClick={() => navigate('/tests')}
              className="px-6 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition"
            >
              {t.nav_tests}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Screenshot-style active exam interface
  const answeredCount = questions.filter((question) => answersState[question.id]?.isVerified).length;
  const progressPercent = questions.length ? Math.round(((currentIndex + 1) / questions.length) * 100) : 0;
  const currentQuestionAnswer = currentQuestion ? answersState[currentQuestion.id] : null;
  const examOptionLetters = ['A', 'B', 'C', 'D'];

  return (
    <div className="min-h-screen bg-[#f7f9ff] dark:bg-slate-950">
      <header className="h-[74px] bg-white/90 dark:bg-slate-900/90 border-b border-indigo-100 dark:border-slate-800 px-5 lg:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <button onClick={() => navigate(-1)} className="w-11 h-11 rounded-xl border border-indigo-100 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-slate-700"><ArrowLeft className="w-5 h-5" /></button>
          <span className="font-extrabold text-sm sm:text-base truncate">Test jarayonida</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden sm:flex items-center gap-2 h-11 px-3 rounded-xl border border-indigo-100 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"><Globe className="w-5 h-5" /> {language === 'ru' ? 'RU' : language === 'en' ? 'EN' : 'UZ'} <ChevronDown className="w-3.5 h-3.5" /></div>
          <button onClick={toggleTheme} className="w-11 h-11 rounded-xl border border-indigo-100 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center"><Moon className="w-5 h-5 text-indigo-900 dark:text-indigo-300" /></button>
          <div className="hidden sm:flex items-center gap-2 pl-1">
            {user?.profile?.avatar ? <img src={user.profile.avatar} alt="" className="w-10 h-10 rounded-full object-cover" /> : <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-200 flex items-center justify-center font-bold">{user?.first_name?.[0] || user?.username?.[0] || 'U'}</div>}
            <div className="leading-tight"><p className="text-xs font-extrabold">{user?.first_name || user?.username || 'Foydalanuvchi'} {user?.last_name || ''}</p><p className="text-[11px] text-emerald-600">● B toifa</p></div>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        <section className="grid grid-cols-1 md:grid-cols-[1.5fr_0.8fr_0.8fr_1fr] bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-5 flex items-center gap-4"><div className="w-11 h-11 rounded-lg bg-blue-600 text-white flex items-center justify-center"><FileText className="w-6 h-6" /></div><div><p className="text-xs text-slate-500 dark:text-slate-400">Test nomi:</p><p className="font-extrabold text-base sm:text-lg truncate max-w-[300px]">{testTitle}</p></div></div>
          <div className="p-5 border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 flex items-center gap-3"><Layers className="w-8 h-8 text-blue-600" /><div><p className="text-xs text-slate-500 dark:text-slate-400">Savollar soni:</p><p className="font-extrabold">{questions.length} ta</p></div></div>
          <div className="p-5 border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 flex items-center gap-3"><Clock className="w-8 h-8 text-blue-600" /><div><p className="text-xs text-slate-500 dark:text-slate-400">Davomiyligi:</p><p className="font-extrabold">{durationMinutes} daqiqa</p></div></div>
          <div className={`p-5 border-t md:border-t-0 md:border-l flex items-center gap-3 ${timeLeft <= 120 ? 'bg-red-50 dark:bg-red-950/50 border-red-100' : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-100'}`}><Clock className={`w-9 h-9 ${timeLeft <= 120 ? 'text-red-600' : 'text-emerald-600'}`} /><div><p className={`text-2xl font-extrabold leading-none ${timeLeft <= 120 ? 'text-red-600' : 'text-emerald-600'}`}>{formatTime(timeLeft)}</p><p className="text-xs font-semibold text-slate-500 mt-1">Qolgan vaqt</p></div></div>
        </section>

        <section className="flex items-center gap-4"><p className="font-extrabold text-lg whitespace-nowrap">Savol <span className="text-blue-600">{currentIndex + 1}</span> <span className="text-slate-400">/ {questions.length}</span></p><div className="h-3 flex-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progressPercent}%` }} /></div><span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">{progressPercent}% bajarildi</span></section>

        {currentQuestion && <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_250px] gap-4">
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100 dark:border-slate-800 shadow-sm p-4 sm:p-5">
            <div className="flex justify-between items-start pb-3 border-b border-slate-100 dark:border-slate-800"><div className="flex items-start gap-2 min-w-0"><span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">?</span><h2 className="font-extrabold text-base sm:text-lg leading-snug">{currentIndex + 1}. {language === 'ru' ? currentQuestion.text_ru : language === 'en' ? currentQuestion.text_en : currentQuestion.text_uz}</h2></div><button type="button" onClick={() => handleToggleFavorite(currentQuestion.id)} className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ml-3 ${currentQuestion.is_favorite ? 'text-blue-600' : 'text-slate-500 hover:text-blue-600'}`}><Bookmark className={`w-5 h-5 ${currentQuestion.is_favorite ? 'fill-current' : ''}`} /><span className="hidden sm:inline">Belgilash</span></button></div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-4">
              {currentQuestion.image ? <div className="rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 min-h-[190px] lg:min-h-[250px] flex items-center justify-center"><img src={currentQuestion.image} alt={t.question} className="w-full h-full max-h-[280px] object-contain" /></div> : <div className="hidden lg:block" />}
              <div className="space-y-2.5">{currentQuestion.options?.map((opt: any, optIdx: number) => { const letter = examOptionLetters[optIdx] || `${optIdx + 1}`; const isSelected = selectedOption === opt.id; const isVerified = currentQuestionAnswer?.isVerified; let cardStyle = 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-slate-800'; let badgeStyle = 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'; if (isSelected && !isVerified) { cardStyle = 'bg-blue-50 dark:bg-blue-950/50 border-blue-600 ring-1 ring-blue-600'; badgeStyle = 'bg-blue-600 text-white'; } if (isVerified) { if (opt.id === currentQuestionAnswer.correctOptionId) { cardStyle = 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-1 ring-emerald-500'; badgeStyle = 'bg-emerald-600 text-white'; } else if (isSelected) { cardStyle = 'bg-red-50 dark:bg-red-950/50 border-red-500 ring-1 ring-red-500'; badgeStyle = 'bg-red-600 text-white'; } else cardStyle = 'opacity-50 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'; } return <button key={opt.id} disabled={isVerified} onClick={() => handleSelectOption(opt.id)} className={`w-full min-h-[52px] px-3 rounded-xl border text-left flex items-center gap-3 transition ${cardStyle}`}><span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${badgeStyle}`}>{letter}</span><span className="text-sm font-semibold flex-1">{language === 'ru' ? opt.text_ru : language === 'en' ? opt.text_en : opt.text_uz}</span>{isSelected && !isVerified && <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />}</button>; })}</div>
            </div>
            {currentQuestionAnswer?.isVerified && <div className={`mt-4 p-3 rounded-xl border text-xs ${currentQuestionAnswer.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}><p className="font-bold">{currentQuestionAnswer.isCorrect ? t.correct_msg : t.incorrect_msg}</p><p className="mt-1"><span className="font-bold">{t.explanation_label} </span>{language === 'ru' ? currentQuestionAnswer.explanation_ru : language === 'en' ? currentQuestionAnswer.explanation_en : currentQuestionAnswer.explanation}</p></div>}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800"><button onClick={handlePrev} disabled={currentIndex === 0} className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-sm disabled:opacity-40 flex items-center justify-center gap-2"><ArrowLeft className="w-4 h-4" /> Oldingi savol</button><label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"><input type="checkbox" checked={markedForLater} onChange={(event) => setMarkedForLater(event.target.checked)} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" /> Keyinroq ko'rish</label><div className="flex gap-2 w-full sm:w-auto"><button onClick={handleFinish} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-sm">Yakunlash</button>{!currentQuestionAnswer?.isVerified ? <button onClick={handleVerifyAnswer} disabled={!selectedOption || submittingAnswer} className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm disabled:opacity-40">{submittingAnswer ? t.loading_screen : 'Javobni tasdiqlash'}</button> : currentIndex < questions.length - 1 ? <button onClick={handleNext} className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2">Keyingi savol <ArrowRight className="w-4 h-4" /></button> : <button onClick={handleFinish} className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm">Natijani ko'rish</button>}</div></div>
          </section>
          <aside className="bg-white dark:bg-slate-900 rounded-2xl border border-indigo-100 dark:border-slate-800 shadow-sm p-5 h-fit"><h3 className="font-extrabold text-base mb-4">Savollar xaritasi</h3><div className="grid grid-cols-5 gap-2">{questions.map((question, idx) => { const answer = answersState[question.id]; const isCurrent = idx === currentIndex; const className = answer?.isVerified ? (answer.isCorrect ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white') : isCurrent ? 'bg-blue-600 text-white ring-2 ring-blue-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'; return <button key={question.id} onClick={() => { setCurrentIndex(idx); setSelectedOption(answersState[question.id]?.selectedOptionId || null); }} className={`h-10 rounded-lg font-bold text-sm transition ${className}`}>{idx + 1}{answer?.isVerified && <span className="block text-[10px] leading-2">✓</span>}</button>; })}</div><div className="mt-5 space-y-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><p><span className="inline-block w-3 h-3 rounded bg-emerald-500 mr-2" />Javob berilgan <span className="float-right">{answeredCount}</span></p><p><span className="inline-block w-3 h-3 rounded bg-blue-600 mr-2" />Joriy savol</p><p><span className="inline-block w-3 h-3 rounded bg-slate-200 dark:bg-slate-700 mr-2" />Javob berilmagan <span className="float-right">{questions.length - answeredCount}</span></p></div></aside>
        </div>}
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-4 py-3 flex items-center gap-3 text-sm"><Lightbulb className="w-6 h-6 text-amber-500 shrink-0" /><p><span className="font-extrabold">Maslahat: </span>Yo'l belgilarini yaxshi o'rganing, ular imtihonda eng ko'p uchraydi!</p></div>
      </main>
    </div>
  );

  // ACTIVE EXAM INTERFACE (legacy fallback kept below for easy rollback)
  const optionLetters = ['A', 'B', 'C', 'D'];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Top Header: Title, Question Navigator, Timer */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400 block">
             FASTPRAVA {t.exam_summary}
          </span>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
            {testTitle}
          </h2>
        </div>

        {/* Server Controlled Timer */}
        <div className={`flex items-center space-x-2 px-4 py-2 rounded-xl font-mono text-sm font-extrabold shadow-sm ${
          timeLeft <= 120
            ? 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 animate-pulse'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
        }`}>
          <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          <span>{formatTime(timeLeft)}</span>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 items-center justify-center">
        {questions.map((q, idx) => {
          const ans = answersState[q.id];
          let bgClass = "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700";
          if (idx === currentIndex) bgClass = "ring-2 ring-brand-500 font-bold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/60";
          if (ans?.isVerified) {
            bgClass = ans.isCorrect
              ? "bg-emerald-500 text-white font-bold border-emerald-600"
              : "bg-red-500 text-white font-bold border-red-600";
          }

          return (
            <button
              key={q.id}
              onClick={() => {
                setCurrentIndex(idx);
                setSelectedOption(answersState[q.id]?.selectedOptionId || null);
              }}
              className={`w-7 h-7 rounded-lg text-[11px] border flex items-center justify-center transition ${bgClass}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Main Question Card */}
      {currentQuestion && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-md space-y-6">
          <div className="flex justify-between items-center text-xs text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-4">
            <span className="font-bold text-slate-700 dark:text-slate-300">
              {t.question} {currentIndex + 1} / {questions.length}
            </span>
            <div className="flex items-center space-x-3">
              <span>B {language === 'ru' ? 'категория' : language === 'en' ? 'category' : 'toifasi'}</span>
              <button
                type="button"
                onClick={() => handleToggleFavorite(currentQuestion.id)}
                title={currentQuestion.is_favorite ? t.remove_favorite : t.add_favorite}
                className={`p-1.5 rounded-lg border transition ${
                  currentQuestion.is_favorite
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${currentQuestion.is_favorite ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
            {language === 'ru' ? currentQuestion.text_ru : language === 'en' ? currentQuestion.text_en : currentQuestion.text_uz}
          </h3>

          {/* Question Image (if any) */}
          {currentQuestion.image && (
            <div className="rounded-xl overflow-hidden max-h-72 flex justify-center bg-slate-50 dark:bg-slate-800 p-2 border border-slate-100 dark:border-slate-700">
              <img
                src={currentQuestion.image}
                alt={t.question}
                className="max-h-64 object-contain rounded-lg"
              />
            </div>
          )}

          {/* Answer Options (A, B, C, D) */}
          <div className="space-y-3 pt-2">
            {currentQuestion.options?.map((opt: any, optIdx: number) => {
              const letter = optionLetters[optIdx] || `${optIdx + 1}`;
              const isSelected = selectedOption === opt.id;
              const isVerified = currentAnswer?.isVerified;

              let cardStyle = "bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-brand-300 dark:hover:border-brand-500 hover:bg-slate-100 dark:hover:bg-slate-700/60";
              let badgeStyle = "bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200";

              if (isSelected && !isVerified) {
                cardStyle = "bg-brand-50 dark:bg-brand-950/70 border-brand-500 text-brand-950 dark:text-brand-100 ring-1 ring-brand-500 shadow-sm";
                badgeStyle = "bg-brand-600 border-brand-600 text-white font-bold";
              }

              // After server verification:
              if (isVerified) {
                if (opt.id === currentAnswer.correctOptionId) {
                  // CORRECT ANSWER: ALWAYS HIGHLIGHT GREEN
                  cardStyle = "bg-emerald-50 dark:bg-emerald-950/70 border-emerald-500 text-emerald-950 dark:text-emerald-100 font-semibold ring-2 ring-emerald-500";
                  badgeStyle = "bg-emerald-600 border-emerald-600 text-white font-bold";
                } else if (isSelected && !currentAnswer.isCorrect) {
                  // SELECTED WRONG ANSWER: HIGHLIGHT RED
                  cardStyle = "bg-red-50 dark:bg-red-950/70 border-red-500 text-red-950 dark:text-red-100 ring-2 ring-red-500";
                  badgeStyle = "bg-red-600 border-red-600 text-white font-bold";
                } else {
                  cardStyle = "opacity-40 bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400";
                }
              }

              return (
                <button
                  key={opt.id}
                  disabled={isVerified}
                  onClick={() => handleSelectOption(opt.id)}
                  className={`w-full p-4 rounded-2xl border text-left flex items-center space-x-3 transition ${cardStyle}`}
                >
                  <span className={`w-8 h-8 rounded-xl border flex items-center justify-center text-xs font-bold flex-shrink-0 ${badgeStyle}`}>
                    {letter}
                  </span>
                  <span className="text-xs sm:text-sm leading-relaxed flex-1">
                    {language === 'ru' ? opt.text_ru : language === 'en' ? opt.text_en : opt.text_uz}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Explanation Box (Revealed when verified) */}
          {currentAnswer?.isVerified && (
            <div className={`p-4 rounded-2xl border text-xs leading-relaxed ${
              currentAnswer.isCorrect
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}>
              <div className="flex items-center space-x-2 font-bold mb-1">
                {currentAnswer.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                )}
                <span>{currentAnswer.isCorrect ? t.correct_msg : t.incorrect_msg}</span>
              </div>
              <p className="mt-1 text-slate-800 dark:text-slate-200">
                 <span className="font-bold">{t.explanation_label} </span>
                 {language === 'ru' ? currentAnswer.explanation_ru : language === 'en' ? currentAnswer.explanation_en : currentAnswer.explanation}
              </p>
            </div>
          )}

          {/* Bottom Action Buttons */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 transition flex items-center justify-center space-x-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
               <span>{t.previous_question}</span>
            </button>

            <div className="flex gap-2 w-full sm:w-auto">
              {!currentAnswer?.isVerified ? (
                <button
                  onClick={handleVerifyAnswer}
                  disabled={!selectedOption || submittingAnswer}
                  className="flex-1 sm:flex-none px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition disabled:opacity-40"
                >
                   {submittingAnswer ? t.loading_screen : language === 'ru' ? 'Проверить ответ' : language === 'en' ? 'Check answer' : 'Javobni tasdiqlash'}
                </button>
              ) : currentIndex < questions.length - 1 ? (
                <button
                  onClick={handleNext}
                  className="flex-1 sm:flex-none px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center space-x-1.5"
                >
                   <span>{t.next_question}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={handleFinish}
                  className="flex-1 sm:flex-none px-6 py-2.5 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition"
                >
                   {t.exam_summary}
                </button>
              )}

              <button
                onClick={handleFinish}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 text-slate-600 dark:text-slate-300 font-bold text-xs rounded-xl transition"
              >
                 {t.submit_test}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
