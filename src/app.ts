export interface AppInfo {
  title: string;
  status: string;
}

export function getAppInfo(): AppInfo {
  return {
    title: 'Puzzle Games',
    status: 'Responsive Binairo-Vorschau',
  };
}
