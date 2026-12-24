import js from "@eslint/js";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default [
  { ignores: ["node_modules/", "coverage/", "public/"] },

  js.configs.recommended,

  {
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.node },
    },
    rules: {
      "no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      eqeqeq: ["error", "always"],
      "prefer-const": "error",
      "no-var": "error",

      "no-console": ["warn", { allow: ["error"] }],
    },
  },

  {
    files: ["scripts/**/*.js"],
    rules: { "no-console": "off" },
  },

  prettier,
];
