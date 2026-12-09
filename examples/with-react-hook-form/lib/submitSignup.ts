/**
 * Stands in for your own signup endpoint: it sends nothing and resolves once
 * the form has "submitted". Replace it with a call to your backend.
 */
export const submitSignup = async (_data: object): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 500));
};
