import marathiJson from './marathi.json';
import { parseContent, type Content } from './schema';

/** The content for each language app. The app for a language loads its own file. */
const CONTENT: Record<string, unknown> = {
  'mr-IN': marathiJson,
};

/** Loads and validates the content for one language. Throws if the file is invalid. */
export function loadContent(language: string): Content {
  const raw = CONTENT[language];
  if (!raw) throw new Error(`no content for language ${language}`);
  return parseContent(raw);
}

export function findCategory(content: Content, id: string) {
  return content.categories.find((category) => category.id === id);
}
