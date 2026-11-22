import type { QualityIssue } from "@/lib/cv/quality";

/**
 * All user-facing UI strings, in Brazilian Portuguese, kept in one place (NFR-12).
 * Dev-only pages (`app/dev/**`) are exempt.
 */
export const strings = {
  home: {
    title: "Quiral",
    intro:
      "Pratique técnicas cirúrgicas básicas no simulador e receba uma avaliação formativa e explicável da técnica das mãos. O vídeo é processado no seu celular e não sai dele.",
    status: "Em desenvolvimento.",
    greeting: (email: string) => `Você entrou como ${email}.`,
    dominantHand: (hand: string) => `Mão dominante: ${hand}.`,
    changeHand: "Alterar mão dominante",
    signOut: "Sair",
    loading: "Carregando…",
  },
  hands: { left: "esquerda", right: "direita" },
  login: {
    title: { signIn: "Entrar", signUp: "Criar conta" },
    emailLabel: "E-mail institucional",
    emailHint: (domains: string) => `Use seu e-mail da UFC (${domains}).`,
    passwordLabel: "Senha",
    passwordHint: (min: number) => `Mínimo de ${min} caracteres.`,
    submit: { signIn: "Entrar", signUp: "Criar conta" },
    busy: "Aguarde…",
    switchTo: { signIn: "Já tenho conta: entrar", signUp: "Primeiro acesso: criar conta" },
    errors: {
      domain: (domains: string) =>
        `Este e-mail não é aceito. Use um e-mail institucional da UFC (${domains}).`,
      credentials: "E-mail ou senha incorretos.",
      exists: "Já existe uma conta com este e-mail. Use “Já tenho conta: entrar”.",
      weakPassword: (min: number) => `Senha fraca. Use pelo menos ${min} caracteres.`,
      rateLimit: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.",
      generic: "Não foi possível entrar agora. Verifique sua conexão e tente novamente.",
    },
  },
  profile: {
    title: "Mão dominante",
    intro:
      "A avaliação compara cada mão com a referência dos preceptores. Diga qual é a sua mão dominante para que o resultado se refira à mão certa.",
    save: "Salvar",
    saving: "Salvando…",
    error: "Não foi possível salvar. Tente novamente.",
  },
  quality: {
    notEvaluable:
      "Não conseguimos acompanhar suas mãos durante tempo suficiente para avaliar esta gravação.",
    retake: "Gravar novamente",
    tips: {
      hand_not_found:
        "Uma das mãos não apareceu no vídeo. Enquadre as duas mãos inteiras, com o simulador no centro da imagem.",
      hand_left_frame:
        "As mãos saíram do enquadramento. Afaste um pouco o celular ou centralize o simulador para que as duas mãos fiquem sempre visíveis.",
      hand_lost:
        "As mãos não foram reconhecidas em parte do vídeo. Melhore a iluminação e evite cobrir os dedos com os instrumentos ou com a outra mão.",
    } satisfies Record<QualityIssue, string>,
  },
} as const;
