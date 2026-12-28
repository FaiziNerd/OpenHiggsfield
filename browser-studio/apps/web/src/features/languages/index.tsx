import { Button } from '@openhiggsfield/ui';
import { useState } from 'react';
import { language, chooseLanguage, translatePage } from '../../kit/language.ts';
import { useLive } from '../../kit/live.ts';

export default function Languages() {
  const current = useLive(language);
  const [note, tell] = useState('');
  return <div className="page page-narrow stack">
    <h1 className="display page-title">Languages</h1>
    <div className="row wrap" translate="no">
      {(['en', 'es', 'ar'] as const).map(code => <Button key={code} aria-pressed={current === code} tone={current === code ? 'lime' : 'soft'}
        onClick={() => { chooseLanguage(code); tell(''); }}>{({ en: 'English', es: 'Español', ar: 'العربية' })[code]}</Button>)}
    </div>
    <p className="dim" translate="no">{current === 'es' ? 'Los controles principales se muestran en español. Activa la traducción local del navegador para el resto del texto visible en esta sesión.' : current === 'ar' ? 'عناصر التحكم الرئيسية بالعربية. فعّل الترجمة المحلية في المتصفح لباقي النصوص الظاهرة في هذه الجلسة.' : 'Choose a language for navigation and common controls. Supported browsers can translate additional visible text on this device.'}</p>
    {current !== 'en' && <Button onClick={() => {
      tell('Loading the browser language pack…');
      void translatePage().then(() => tell('On-device translation enabled.')).catch(e => tell(e.message));
    }} translate="no">{current === 'es' ? 'Traducir el texto visible en este dispositivo' : 'ترجمة النصوص الظاهرة على هذا الجهاز'}</Button>}
    <p role="status">{note}</p>
  </div>;
}
