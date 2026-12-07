import config from "@deliup/config/eslint";

export default [
  ...config,
  {
    rules: {
      "react/react-in-jsx-scope": "off",
    },
  },
];
