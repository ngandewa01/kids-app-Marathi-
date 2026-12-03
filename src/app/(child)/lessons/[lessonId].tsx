import { useLocalSearchParams } from 'expo-router';

/** Loaded when the route is first shown, not at app start: see lessons/index.tsx. */
export default function Lesson() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LessonPlayerScreen } = require('../../../features/lessons/LessonPlayerScreen');
  return <LessonPlayerScreen lessonId={String(lessonId)} />;
}
