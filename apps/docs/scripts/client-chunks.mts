const REACT_MODULE = /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/;

// Setting codeSplitting keeps Farm from copying shared chunks under 32 KB into
// each reader, which grows every page's first-load JavaScript by about 5%.
export const CLIENT_OUTPUT = {
  strictExecutionOrder: true,
  codeSplitting: {
    groups: [
      {
        name: (moduleId: string) =>
          REACT_MODULE.test(moduleId) ? "react" : null,
      },
    ],
  },
};
