export const trimTrailingSlashes = (value: string) => {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end -= 1;
  return value.slice(0, end);
};

export const adkSessionsUrl = (api: string, appName: string, userId: string) =>
  `${trimTrailingSlashes(api)}/apps/${encodeURIComponent(appName)}/users/${encodeURIComponent(userId)}/sessions`;
