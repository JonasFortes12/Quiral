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
    greeting: (email: string) => `Você entrou como ${email}.`,
    dominantHand: (hand: string) => `Mão dominante: ${hand}.`,
    changeHand: "Alterar mão dominante",
    signOut: "Sair",
    loading: "Carregando…",
    practicesTitle: "Práticas",
    preceptorLink: "Modo preceptor: gravar referência",
    adminLink: "Administração: recalcular referência",
  },
  common: {
    back: "Voltar ao início",
    noAccess: "Esta área é restrita.",
  },
  criteria: {
    intro:
      "Antes de gravar, veja o que será avaliado. Os mesmos critérios geram o retorno depois da análise.",
    capture: "Como gravar",
    evaluated: "O que será avaliado",
    draft: "Texto provisório, ainda em revisão pelos preceptores.",
    start: "Começar: enviar vídeo",
  },
  analyzer: {
    pickVideo: "Vídeo da prática",
    pickHint: "Escolha um vídeo gravado com o celular. Ele é analisado aqui e não sai do aparelho.",
    analyze: "Analisar",
    cancel: "Cancelar",
    loadingModel: "Preparando a análise…",
    progress: (done: number, total: number) => `Analisando quadro ${done} de ${total}…`,
    cancelled: "Análise cancelada.",
    error: "Não foi possível analisar este vídeo. Tente outro arquivo.",
  },
  student: {
    title: (practice: string) => `Enviar vídeo: ${practice}`,
    submitting: "Salvando resultado…",
    submitError: "Não foi possível salvar o resultado. Verifique sua conexão e tente novamente.",
    retry: "Tentar novamente",
  },
  results: {
    title: "Resultado",
    disclaimer:
      "Avaliação formativa, para apoiar o treino. Não é uma nota e não substitui o preceptor.",
    preliminary:
      "Referência preliminar: baseada em poucos preceptores. Use o resultado com cautela.",
    noReference:
      "Referência indisponível para esta versão da análise. Mostramos seus valores, sem comparação.",
    yourValue: "Seu valor",
    band: "Faixa dos preceptores (P10–P90)",
    noValue: "Sem medição: a mão não foi acompanhada o suficiente.",
    status: {
      low: "▼ Abaixo da faixa dos preceptores",
      within: "✓ Dentro da faixa dos preceptores",
      high: "▲ Acima da faixa dos preceptores",
      none: "– Sem comparação",
    },
    withinFeedback: "Seu valor ficou dentro da faixa observada nos preceptores.",
    newAnalysis: "Fazer nova análise",
    notFound: "Resultado não encontrado.",
  },
  preceptor: {
    title: "Modo preceptor",
    intro: (practice: string) =>
      `Grave uma repetição de "${practice}" do mesmo jeito que os alunos: mesma posição do celular e enquadramento. Cada repetição entra na referência.`,
    save: "Salvar repetição na referência",
    saving: "Salvando…",
    saved: "Repetição salva.",
    saveError: "Não foi possível salvar. Tente novamente.",
    count: (n: number) => `Suas repetições nesta versão da análise: ${n}.`,
  },
  admin: {
    title: "Referência dos preceptores",
    intro: (version: string) => `Versão da análise: ${version}.`,
    recompute: "Recalcular referência",
    recomputing: "Recalculando…",
    error: "Não foi possível recalcular. Tente novamente.",
    empty: "Ainda não há referência para esta versão.",
    columns: { criterion: "Critério", n: "n", experts: "Preceptores", mean: "Média", sd: "DP", band: "P10–P90" },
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
    missing: "Seu perfil não foi encontrado. Saia e entre novamente; se continuar, avise o administrador.",
  },
  quality: {
    notEvaluable:
      "Não conseguimos acompanhar suas mãos durante tempo suficiente para avaliar esta gravação.",
    retakeHint: "Grave de novo seguindo as dicas e escolha o novo vídeo acima.",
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
