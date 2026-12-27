export const textPrefixEnd = (text: string, limit: number) => {
  if (limit >= text.length) return limit;
  const last = text.charCodeAt(limit - 1);
  return last >= 0xd800 && last <= 0xdbff ? limit - 1 : limit;
};
