import { useEffect, useRef, useState } from 'react';
import { Globe, RotateCcw, ChevronDown, Search } from 'lucide-react';

const LANGUAGES: { code: string; label: string; native: string }[] = [
  { code: 'en', label: 'English (Default)', native: 'English' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'zh-CN', label: 'Chinese (Simplified)', native: '简体中文' },
  { code: 'zh-TW', label: 'Chinese (Traditional)', native: '繁體中文' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'ko', label: 'Korean', native: '한국어' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'tr', label: 'Turkish', native: 'Türkçe' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'ru', label: 'Russian', native: 'Русский' },
  { code: 'it', label: 'Italian', native: 'Italiano' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'ms', label: 'Malay', native: 'Bahasa Melayu' },
  { code: 'nl', label: 'Dutch', native: 'Nederlands' },
  { code: 'pl', label: 'Polish', native: 'Polski' },
  { code: 'sv', label: 'Swedish', native: 'Svenska' },
  { code: 'th', label: 'Thai', native: 'ไทย' },
  { code: 'vi', label: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'el', label: 'Greek', native: 'Ελληνικά' },
  { code: 'he', label: 'Hebrew', native: 'עברית' },
  { code: 'fa', label: 'Persian', native: 'فارسی' },
  { code: 'sw', label: 'Swahili', native: 'Kiswahili' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'uk', label: 'Ukrainian', native: 'Українська' },
];

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement?: new (
          options: { pageLanguage: string; autoDisplay: boolean },
          elementId: string
        ) => unknown;
      };
    };
  }
}

export function LanguageSelector() {
  const [open, setOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('en');
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize hidden Google Page Translator Element
    window.googleTranslateElementInit = () => {
      const ctor = window.google?.translate?.TranslateElement;
      if (ctor) {
        new ctor({ pageLanguage: 'en', autoDisplay: false }, 'google_translate_element_hidden');
      }
    };

    if (!document.getElementById('google-translate-script')) {
      const script = document.createElement('script');
      script.id = 'google-translate-script';
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      document.body.appendChild(script);
    }

    const handleClickOutside = (ev: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const applyGoogleTranslation = (langCode: string) => {
    setSelectedLang(langCode);
    setOpen(false);

    if (langCode === 'en') {
      // Clear googtrans cookies and revert Google Translate element to English
      document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname};`;
      const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo');
      if (combo) {
        combo.value = 'en';
        combo.dispatchEvent(new Event('change'));
      }
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
      return;
    }

    document.cookie = `googtrans=/en/${langCode}; path=/`;
    const combo = document.querySelector<HTMLSelectElement>('.goog-te-combo');
    if (combo) {
      combo.value = langCode;
      combo.dispatchEvent(new Event('change'));
    }
    document.documentElement.lang = langCode;
    document.documentElement.dir = ['ar', 'he', 'fa', 'ur'].includes(langCode) ? 'rtl' : 'ltr';
  };

  const filtered = LANGUAGES.filter(
    (l) =>
      l.label.toLowerCase().includes(search.toLowerCase()) ||
      l.native.toLowerCase().includes(search.toLowerCase()) ||
      l.code.toLowerCase().includes(search.toLowerCase())
  );

  const currentObj = LANGUAGES.find((l) => l.code === selectedLang) || LANGUAGES[0];

  return (
    <div className="relative flex items-center gap-1.5" ref={dropdownRef}>
      {/* Hidden Google Translate Widget Mount */}
      <div id="google_translate_element_hidden" aria-hidden="true" />

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="akrmna-gold-surface flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
        title="Translate Platform Language"
      >
        <Globe className="w-3.5 h-3.5 akrmna-gold-text-accent" />
        <span className="hidden sm:inline">{currentObj.native}</span>
        <span className="sm:hidden uppercase">{currentObj.code}</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {selectedLang !== 'en' && (
        <button
          type="button"
          onClick={() => applyGoogleTranslation('en')}
          className="akrmna-gold-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          title="Cancel translation and return to English"
        >
          <RotateCcw className="w-3 h-3" />
          <span className="hidden md:inline">Default EN</span>
        </button>
      )}

      {open && (
        <div className="akrmna-gold-container absolute right-0 top-full mt-2 w-72 rounded-xl shadow-xl z-50 p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold tracking-wide">Google Page Translator</span>
            {selectedLang !== 'en' && (
              <button
                type="button"
                onClick={() => applyGoogleTranslation('en')}
                className="text-xs font-semibold akrmna-gold-text-accent hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset English
              </button>
            )}
          </div>

          <div className="relative mb-2">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 akrmna-gold-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search any language..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border"
            />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
            {filtered.map((lang) => {
              const active = lang.code === selectedLang;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => applyGoogleTranslation(lang.code)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                    active ? 'akrmna-gold-btn font-semibold' : 'akrmna-gold-tab'
                  }`}
                >
                  <span>{lang.label}</span>
                  <span className={active ? 'text-white/90' : 'akrmna-gold-text-muted'}>{lang.native}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
