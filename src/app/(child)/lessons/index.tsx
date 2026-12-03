/**
 * The lesson screens are loaded when this route is first shown, not when the app starts: they bring
 * in the content code, and the bundler would otherwise evaluate all of it before the first screen.
 */
export default function Lessons() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { LessonListScreen } = require('../../../features/lessons/LessonListScreen');
  return <LessonListScreen />;
}
