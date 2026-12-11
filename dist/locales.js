export const languages = [
  { code: 'ru', label: 'Русский', available: true },
  { code: 'en', label: 'English', available: true },
];

export function selectLocale(search, storage) {
  const available = code => languages.some(language => language.code === code && language.available);
  const requested = new URLSearchParams(search).get('lang');
  let saved;
  try { saved = storage.getItem('vorontsov-audiobook:language:v1'); } catch { /* Storage is optional. */ }
  const locale = available(requested) ? requested : available(saved) ? saved : 'ru';
  try { storage.setItem('vorontsov-audiobook:language:v1', locale); } catch { /* Explicit language links still work. */ }
  return locale;
}

export const messages = {
  ru: {
    memoir: 'Мемуары', listen: 'Слушать историю', soon: 'Скоро',
    description: 'Слушайте онлайн или скачивайте главы, чтобы история всегда была рядом.',
    chapter: 'Глава', part: 'Часть', preface: 'Предисловие', afterword: 'Послесловие',
    introduction: 'Перед началом истории', conclusion: 'В завершение истории',
    play: 'Слушать', pause: 'Пауза', download: 'Скачать', mp3: 'MP3',
    mute: 'Выключить звук', unmute: 'Включить звук', seek: 'Позиция',
    resume: 'Продолжить', saved: 'Вы остановились здесь', completed: 'Прослушано',
    stopped: 'Остановились на', of: 'из', speed: 'Скорость',
    audioError: 'Не удалось загрузить аудио. Проверьте соединение и нажмите «Слушать» ещё раз. Файл также можно скачать.',
    playBlocked: 'Нажмите кнопку воспроизведения, чтобы продолжить.',
    storageError: 'Браузер запретил сохранение прогресса. Слушать книгу по-прежнему можно.',
    storageUnavailable: 'Сохранение прогресса недоступно в этом браузере. Разрешите хранение данных сайта, чтобы продолжать с места остановки.',
    reset: 'Сбросить прогресс прослушивания', resetDone: 'Прогресс прослушивания сброшен.',
    noteTitle: 'Ваша история продолжится',
    note: 'Мы запоминаем главу и место остановки в этом браузере. Возвращайтесь к книге в удобное время — регистрация не нужна.',
    storageDetail: 'Прогресс сохраняется на этом устройстве. Очистка данных браузера или приватный режим могут удалить его.',
    contents: 'К оглавлению', previous: 'Предыдущая глава', next: 'Следующая глава',
    backward: 'Назад на 15 секунд', forward: 'Вперёд на 15 секунд',
    skipLink: 'Перейти к главам', languageChoice: 'Выбрать язык', languageMenu: 'Язык сайта',
    partNavigation: 'Части аудиокниги', resumeRegion: 'Продолжить прослушивание',
    playerRegion: 'Аудиоплеер', seekGeneral: 'Позиция воспроизведения', speedControl: 'Скорость воспроизведения',
    loading: 'Загружаем оглавление…', contentError: 'Не удалось загрузить оглавление. Пожалуйста, обновите страницу.',
    listenerCount: count => `Уникальные слушатели: ${count.toLocaleString('ru')}`,
    listenerLoading: 'Уникальные слушатели: загрузка…', listenerUnavailable: 'Уникальные слушатели: временно недоступно',
    stats: (duration) => `4 части · 24 главы · ${Math.floor(duration / 3600)} ч ${Math.floor(duration % 3600 / 60)} мин`,
    chapterRange: (start, end) => `Главы ${start}–${end}`,
    size: bytes => `${(bytes / (1024 * 1024)).toLocaleString('ru', { maximumFractionDigits: 1 })} МБ`,
  },
  en: {
    memoir: 'A Memoir', listen: 'Listen to the story', soon: 'Coming soon',
    description: 'Listen online or download individual chapters to take the story with you.',
    chapter: 'Chapter', part: 'Part', preface: 'Preface', afterword: 'Afterword',
    introduction: 'Before the story begins', conclusion: 'At the close of the story',
    play: 'Play', pause: 'Pause', download: 'Download', mp3: 'MP3',
    mute: 'Mute', unmute: 'Unmute', seek: 'Playback position',
    resume: 'Continue listening', saved: 'Pick up where you left off', completed: 'Completed',
    stopped: 'Paused at', of: 'of', speed: 'Speed',
    audioError: 'The audio could not be loaded. Check your connection and press Play again. You can also download the file.',
    playBlocked: 'Press Play to continue listening.',
    storageError: 'Your browser has blocked progress saving. You can still listen to the book.',
    storageUnavailable: 'Your browser cannot save listening progress. Allow site data to pick up where you left off.',
    reset: 'Reset listening progress', resetDone: 'Listening progress has been reset.',
    noteTitle: 'Your story will continue',
    note: 'We remember your chapter and exact position in this browser. Come back whenever you like — no account needed.',
    storageDetail: 'Progress is saved on this device, separately for each language. Clearing browser data or using private browsing may remove it.',
    contents: 'Back to chapters', previous: 'Previous chapter', next: 'Next chapter',
    backward: 'Back 15 seconds', forward: 'Forward 15 seconds',
    skipLink: 'Skip to chapters', languageChoice: 'Choose language', languageMenu: 'Website language',
    partNavigation: 'Audiobook parts', resumeRegion: 'Continue listening',
    playerRegion: 'Audio player', seekGeneral: 'Playback position', speedControl: 'Playback speed',
    loading: 'Loading chapters…', contentError: 'The chapter list could not be loaded. Please refresh the page.',
    listenerCount: count => `Unique listeners: ${count.toLocaleString('en')}`,
    listenerLoading: 'Unique listeners: loading…', listenerUnavailable: 'Unique listeners: temporarily unavailable',
    stats: duration => `4 parts · 24 chapters · ${Math.floor(duration / 3600)} hr ${Math.floor(duration % 3600 / 60)} min`,
    chapterRange: (start, end) => `Chapters ${start}–${end}`,
    size: bytes => `${(bytes / (1024 * 1024)).toLocaleString('en', { maximumFractionDigits: 1 })} MB`,
  },
};
