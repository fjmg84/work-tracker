// Tokens de GitHub: se leen del entorno (.env), una variable por cuenta:
// GITHUB_TOKEN_<USERNAME en mayúsculas, con caracteres no alfanuméricos → _>.
import { githubTokenEnvVar } from "../shared/contract";

export function getGitHubToken(username: string): string | null {
  const token = process.env[githubTokenEnvVar(username)]?.trim();
  return token ? token : null;
}
