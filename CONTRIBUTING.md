# How we work in this repository

The rules of the panel. They apply equally to a person and to an agent.
The Angular conventions, the tests and internationalization are
explained in the [README](README.md).

## Proposing a collaboration

This project is created and maintained by Verónica Serna Pérez
([cookyourwebai.es](https://cookyourwebai.es)). Ideas and help are welcome, in English or Spanish.

1. **Open an issue first** and describe the idea: the problem, what you would change and why.
   Wait for a reply before writing code.
2. **Keep pull requests small**, one change each, against `develop`.
3. **Tests first:** the failing test travels with the code that makes it pass.
4. **Conventional commits** (`fix:`, `feat:`, `docs:`...), explaining why.
5. **Never include** secrets, tokens, webhook paths or anyone's personal data.

The code is under [PolyForm Noncommercial 1.0.0](LICENSE): you can use, study and change it for
noncommercial purposes. Commercial use needs permission.

## Language: commits and comments in English

Since 8 October 2026. The repository is public and read by companies from
abroad, so what is written from now on goes in English:

- **Commit messages and PR descriptions, in English.** They are the first thing read
  in the history. The conventional format is kept (`fix:`, `feat:`...) and so is
  the rule of explaining the why.
- **Comments in new code, or in code you touch, in English.**
- **Domain names stay in Spanish** (`Oferta`, `Candidatura`,
  `autenticacion`, `ClavesPublicas`...). They are the language of the business, a
  job search in Spain, and the code uses the same words (ubiquitous
  language). They are not renamed.
- **Old comments are not translated all at once:** they move to English when that file
  is touched. Translating everything at once fills the history with noise.
- **Documentation stays bilingual:** `README.md` in English and `README.es.md` in
  Spanish, with the same facts.
