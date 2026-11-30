import { useI18n } from "@/i18n";
import { Button } from "@/components/ui/button";

export function LanguageToggle() {
  const { lang, setLang } = useI18n();
  return <div role="group" aria-label="Language / भाषा" className="flex gap-1">
    {(["en", "hi"] as const).map((code) => <Button key={code} type="button" lang={code}
      variant={lang === code ? "default" : "outline"} aria-pressed={lang === code}
      onClick={() => setLang(code)}>{code === "en" ? "English" : "हिंदी"}</Button>)}
  </div>;
}