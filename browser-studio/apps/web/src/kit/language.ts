import { live } from '@openhiggsfield/studio-core';
import { useEffect } from 'react';
import { useLive } from './live.ts';

const labels = {
  Home: ['Inicio', 'الرئيسية'], Image: ['Imagen', 'صورة'], Video: ['Vídeo', 'فيديو'], Audio: ['Audio', 'صوت'],
  Agentic: ['Agente', 'الوكيل'], Studios: ['Estudios', 'الاستوديوهات'], Community: ['Comunidad', 'المجتمع'],
  Contests: ['Concursos', 'المسابقات'], Arena: ['Arena', 'الساحة'], Learn: ['Aprender', 'تعلّم'], More: ['Más', 'المزيد'],
  New: ['Nuevo', 'جديد'], Library: ['Biblioteca', 'المكتبة'], Sources: ['Fuentes', 'المصادر'], Pricing: ['Precios', 'الأسعار'],
  'Get started': ['Empezar', 'ابدأ'], 'Sign in': ['Iniciar sesión', 'تسجيل الدخول'], Search: ['Buscar', 'بحث'],
  Create: ['Crear', 'إنشاء'], 'Create video': ['Crear vídeo', 'إنشاء فيديو'], 'Edit video': ['Editar vídeo', 'تحرير الفيديو'],
  Recreate: ['Recrear', 'إعادة الإنشاء'], Generate: ['Generar', 'توليد'], Download: ['Descargar', 'تنزيل'],
  'Cinema Studio': ['Estudio de cine', 'استوديو السينما'], 'Editing Room': ['Sala de edición', 'غرفة التحرير'],
  'Camera moves': ['Movimientos de cámara', 'حركات الكاميرا'], Effects: ['Efectos', 'المؤثرات'],
  Apps: ['Aplicaciones', 'التطبيقات'], Languages: ['Idiomas', 'اللغات'], Translate: ['Traducir', 'ترجمة'],
  'New project': ['Nuevo proyecto', 'مشروع جديد'], 'New contest': ['Nuevo concurso', 'مسابقة جديدة'],
  'Create contest': ['Crear concurso', 'إنشاء مسابقة'], 'Creative brief': ['Encargo creativo', 'الموجز الإبداعي'],
  'Write together': ['Escribir juntos', 'الكتابة معاً'], 'Start room': ['Crear sala', 'إنشاء غرفة'],
  'Join room': ['Unirse a la sala', 'الانضمام إلى الغرفة'], 'Add shot': ['Añadir plano', 'إضافة لقطة'],
  'Share your work': ['Comparte tu trabajo', 'شارك عملك'], 'Open project file': ['Abrir proyecto', 'فتح ملف مشروع'],
  'Your videos': ['Tus vídeos', 'فيديوهاتك'], 'Your images': ['Tus imágenes', 'صورك'], 'Your sounds': ['Tus sonidos', 'أصواتك'],
  'Train a LoRA': ['Entrenar una LoRA', 'تدريب LoRA'], 'Translate a video': ['Traducir un vídeo', 'ترجمة فيديو'],
  'Convert locally': ['Convertir localmente', 'تحويل محلي'], Cancel: ['Cancelar', 'إلغاء'], Save: ['Guardar', 'حفظ'],
  Open: ['Abrir', 'فتح'], Close: ['Cerrar', 'إغلاق'], Delete: ['Eliminar', 'حذف'], Export: ['Exportar', 'تصدير'],
  'Check my computer': ['Verificar mi equipo', 'فحص جهازي'], 'Create on your own GPU': ['Crea con tu GPU', 'أنشئ باستخدام معالج الرسوميات لديك'],
} as Record<string, [string, string]>;
export type Locale = 'en' | 'es' | 'ar';
interface Translator { translate(text: string): Promise<string>; destroy(): void }
type Factory = { create(options: { sourceLanguage: string; targetLanguage: string }): Promise<Translator> };
const key = 'openhiggsfield.language';
function initial(): Locale {
  try { const saved = localStorage.getItem(key); if (saved === 'es' || saved === 'ar') return saved; } catch { /* Private storage. */ }
  return 'en';
}
export const language = live(initial());
const engine = live<Translator | null>(null);
export function chooseLanguage(value: Locale) {
  engine.get()?.destroy();
  engine.set(null);
  language.set(value);
  try { localStorage.setItem(key, value); } catch { /* Changes still apply to this session. */ }
}
export async function translatePage() {
  const factory = (globalThis as typeof globalThis & { Translator?: Factory }).Translator;
  if (!factory) throw Error('This browser has no on-device Translator. Built-in labels remain available.');
  const targetLanguage = language.get();
  const translator = await factory.create({ sourceLanguage: 'en', targetLanguage });
  if (targetLanguage === language.get()) engine.set(translator);
  else translator.destroy();
}
export function useLanguage() {
  const locale = useLive(language);
  const translator = useLive(engine);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    if (locale === 'en') return;
    let active = true;
    const originals = new WeakMap<Text, { source: string; result: string }>();
    const cache = new Map<string, Promise<string>>();
    function apply(text: Text) {
      if (!text.parentElement || text.parentElement.closest('script,style,code,pre,textarea,option,[translate="no"],[contenteditable]')) return;
      const source = text.data;
      if (originals.get(text)?.result === source) return;
      const words = source.trim();
      if (!/[A-Za-z]/.test(words) || words.length > 1200 || /^(https?:|blob:|data:)/.test(words)) return;
      function replace(value: string) {
        if (!active || !text.isConnected || text.data !== source || !value || value === words) return;
        const result = source.replace(words, () => value);
        originals.set(text, { source, result });
        text.data = result;
      }
      const local = Object.hasOwn(labels, words) && labels[words]![locale === 'es' ? 0 : 1];
      if (local) replace(local);
      else if (translator) {
        if (!cache.has(words)) cache.set(words, translator.translate(words).catch(() => words));
        void cache.get(words)!.then(replace);
      }
    }
    function visit(root: Node, callback: (node: Text) => void) {
      if (root.nodeType === Node.TEXT_NODE) return callback(root as Text);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) callback(walker.currentNode as Text);
    }
    const observer = new MutationObserver(records => {
      for (const r of records) if (r.type === 'characterData') apply(r.target as Text);
      else for (const item of r.addedNodes) visit(item, apply);
    });
    visit(document.body, apply);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    return () => {
      active = false;
      observer.disconnect();
      visit(document.body, text => { const old = originals.get(text); if (old && text.data === old.result) text.data = old.source; });
    };
  }, [locale, translator]);
}
