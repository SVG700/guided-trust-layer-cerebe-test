import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { Lesson as LessonId } from "../api";
import type { Lang } from "../config";
import { t } from "../i18n";
import { LESSONS, SLIDE_MS } from "../lessons";
import { C } from "../theme";
import { speak, stopSpeaking } from "../voice";
import { Big, IconTile, Screen, TopBar, s } from "../ui";

export function Lesson({ lang, lesson, onDone }: { lang: Lang; lesson: LessonId; onDone: () => void }) {
  const L = LESSONS[lesson];
  const [i, setI] = useState(0);
  const slide = L.slides[i];
  const last = i === L.slides.length - 1;

  useEffect(() => {
    void speak(slide[lang], lang);
    if (last) return stopSpeaking;
    const id = setTimeout(() => setI((x) => x + 1), SLIDE_MS);
    return () => { clearTimeout(id); stopSpeaking(); };
  }, [i, lang, last, slide]);

  return (
    <Screen>
      <TopBar onBack={onDone} backLabel={t("back", lang)} title={L.title[lang]} />
      <View style={{ flexDirection: "row", gap: 6 }}>
        {L.slides.map((_, k) => (
          <View key={k} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: k <= i ? C.gold500 : C.line }} />
        ))}
      </View>
      <Pressable onPress={() => !last && setI(i + 1)} accessibilityRole="button"
        style={{ backgroundColor: C.card, borderRadius: 28, borderWidth: 1, borderColor: C.line, padding: 28, alignItems: "center", gap: 18, minHeight: 340, justifyContent: "center" }}>
        <IconTile name={slide.icon} size={120} iconSize={58} />
        <Text style={[s.h2, { textAlign: "center", lineHeight: 34 }]}>{slide[lang]}</Text>
      </Pressable>
      <Big icon="speaker" label={t("hearAgain", lang)} variant="secondary" onPress={() => void speak(slide[lang], lang)} />
      {last ? <Big icon="check" label={t("done", lang)} onPress={onDone} /> : null}
    </Screen>
  );
}

export function LessonsMenu({ lang, onPick, onBack }: { lang: Lang; onPick: (l: LessonId) => void; onBack: () => void }) {
  return (
    <Screen>
      <TopBar onBack={onBack} backLabel={t("back", lang)} />
      <Text style={s.h1}>{t("lessonsTitle", lang)}</Text>
      {(Object.keys(LESSONS) as LessonId[]).map((id) => (
        <Big key={id} icon={LESSONS[id].slides[0].icon} label={LESSONS[id].title[lang]} variant="secondary" onPress={() => onPick(id)} />
      ))}
    </Screen>
  );
}
