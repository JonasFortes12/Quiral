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
    practicesEmpty: "Nenhuma prática disponível ainda.",
    preceptorsTitle: "Preceptores",
    practiceAuthor: (name: string) => `Por ${name}`,
    preceptorLink: "Minhas práticas e referências",
    adminLink: "Administração: referência dos preceptores",
    historyLink: "Meu histórico",
  },
  history: {
    title: "Meu histórico",
    intro: "Suas práticas avaliadas, da mais recente para a mais antiga.",
    empty: "Você ainda não tem práticas avaliadas. Escolha uma prática no início para começar.",
    loadError: "Não foi possível carregar o histórico.",
    withinCount: (within: number, total: number) =>
      `${within} de ${total} ${total === 1 ? "critério" : "critérios"} dentro da referência`,
    noComparison: "Sem comparação",
  },
  common: {
    back: "Voltar ao início",
    home: "Início",
    criteria: "Critérios",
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
    pickCta: "Escolher vídeo",
    swap: "Trocar vídeo",
    retake: "Escolher outro vídeo",
    privacy: "O vídeo é analisado aqui e não sai do aparelho.",
    pickFirst: "Escolha um vídeo para começar.",
    analyze: "Analisar",
    cancel: "Cancelar",
    running: "Analisando o vídeo…",
    loadingModel: "Preparando a análise…",
    cancelled: "Análise cancelada.",
    error: "Não foi possível analisar este vídeo. Tente outro arquivo.",
    /** Live view during analysis: raw per-frame readings, display only. */
    live: {
      caption: "Leitura do quadro.",
      captionRest: "O resultado usa o vídeo inteiro.",
      orientation: "Orientação da palma",
      distance: "Polegar–indicador",
      dominantShort: "D",
      nonDominantShort: "ND",
      notDetected: "não detectada",
      empty: "—",
      anchorStart: "0° baixo",
      anchorEnd: "180° cima",
      onDevice: "No aparelho",
      frame: (done: number, total: number) => `Quadro ${done} de ${total}`,
    },
  },
  student: {
    title: "Analisar vídeo",
    submitting: "Salvando resultado…",
    submitError: "Não foi possível salvar o resultado. Verifique sua conexão e tente novamente.",
    retry: "Tentar novamente",
  },
  results: {
    title: "Resultado",
    disclaimer:
      "Avaliação formativa, para apoiar o treino. Não é uma nota e não substitui o preceptor.",
    noReference:
      "Referência indisponível para esta versão da análise. Mostramos seus valores, sem comparação.",
    band: "Faixa dos preceptores (P10–P90)",
    noValue: "Sem medição: a mão não foi acompanhada o suficiente.",
    status: {
      low: "Abaixo da faixa dos preceptores",
      within: "Dentro da faixa dos preceptores",
      high: "Acima da faixa dos preceptores",
      none: "Sem comparação",
    },
    you: "Você",
    valueLabel: "seu valor",
    tipPrefix: "Dica:",
    hand: { dominant: "Mão dominante", non_dominant: "Mão não dominante" },
    priorities: "Para ajustar primeiro",
    others: "Demais critérios",
    all: "Critérios avaliados",
    summaryAdjust: "Comece pelo que está fora da faixa. Abaixo ficam os critérios dentro da faixa.",
    summaryWithin:
      "Todos os critérios ficaram dentro da faixa dos preceptores. Isso mostra proximidade com a referência, não garante a técnica correta.",
    preliminaryWithDisclaimer:
      "Avaliação formativa, para apoiar o treino. Não é uma nota e não substitui o preceptor. A referência é preliminar, baseada em poucas repetições: use o resultado com cautela.",
    referenceBy: (name: string, n: number) =>
      `Referência de ${name}, ${n} ${n === 1 ? "repetição" : "repetições"}.`,
    howToRead: "Como ler a faixa",
    howToReadBody:
      "A faixa verde mostra onde ficou a maior parte (80%) das repetições do preceptor. A marca violeta é o seu valor.",
    noGuidance: "Ainda não há orientação escrita para este critério.",
    gaugeFar: (max: string) => `${max} afastados`,
    withinFeedback: "Seu valor ficou dentro da faixa observada nos preceptores.",
    newAnalysis: "Fazer nova análise",
    notFound: "Resultado não encontrado.",
    loadError: "Não foi possível carregar o resultado. Verifique a conexão e tente novamente.",
    referenceError:
      "Não foi possível carregar a referência dos preceptores. Seus valores aparecem sem comparação; tente novamente.",
    empty: "Esta análise ainda não tem resultados para mostrar.",
    retry: "Tentar novamente",
  },
  preceptor: {
    title: "Gravar repetição",
    intro:
      "Grave do mesmo jeito que os alunos: mesma posição do celular e enquadramento. Cada repetição salva entra na referência desta prática.",
    noteLabel: "Nota da repetição",
    noteHint:
      "O vídeo não é guardado: descreva esta repetição para reconhecê-la depois. Ex.: com luva, luz da janela.",
    save: "Salvar repetição na referência",
    saving: "Salvando…",
    saved: "Repetição salva.",
    saveError: "Não foi possível salvar. Tente novamente.",
    count: (n: number) => `Suas repetições nesta versão da análise: ${n}.`,
  },
  manage: {
    title: "Minhas práticas",
    allTitle: "Práticas",
    intro: "Crie práticas e grave as repetições que formam a referência de cada uma.",
    empty: "Você ainda não criou nenhuma prática.",
    create: "Nova prática",
    needName: "Antes de criar uma prática, informe seu nome. Ele aparece para os alunos como autor.",
    needNameLink: "Informar nome",
    noAuthor: "autor sem nome",
    status: { draft: "Rascunho", published: "Publicada", archived: "Arquivada" },
    statusHelp: {
      draft: "Visível só para você. Publique para que os alunos a vejam.",
      published: "Visível no catálogo dos alunos.",
      archived: "Fora do catálogo. Os alunos ainda abrem os resultados antigos.",
    },
    form: {
      title: "Título",
      instructions: "Instruções de prática e gravação",
      instructionsHint: "O aluno lê estas instruções antes de gravar. Diga qual gesto fazer e como posicionar o celular.",
      create: "Criar prática",
      save: "Salvar alterações",
      saving: "Salvando…",
      saved: "Alterações salvas.",
      error: "Não foi possível salvar. Tente novamente.",
    },
    edit: "Dados da prática",
    publish: "Publicar",
    publishHint: "Grave ao menos uma repetição de referência para publicar.",
    archive: "Arquivar",
    delete: "Excluir prática",
    deleteConfirm: "Excluir esta prática e todas as repetições de referência? Esta ação não pode ser desfeita.",
    deleteInUse: "Esta prática já tem análises de alunos e não pode ser excluída. Arquive-a para tirá-la do catálogo.",
    actionError: "Não foi possível concluir. Tente novamente.",
    references: "Repetições de referência",
    referencesIntro: (version: string) =>
      `Versão da análise: ${version}. Só as repetições desta versão formam a referência.`,
    referencesEmpty: "Nenhuma repetição gravada nesta versão.",
    olderTitle: "Versões anteriores",
    olderIntro: "Repetições de versões antigas da análise. Elas não entram na referência atual.",
    olderEmpty: "Nenhuma repetição de versões anteriores.",
    showOlder: "Ver versões anteriores",
    showCurrent: "Ver versão atual",
    record: "Gravar repetição",
    editNote: "Editar nota",
    saveNote: "Salvar nota",
    cancel: "Cancelar",
    remove: "Remover",
    removeConfirm: "Remover esta repetição da referência? A referência é recalculada sem ela.",
    back: "Minhas práticas",
  },
  admin: {
    title: "Referência dos preceptores",
    intro: (version: string) =>
      `Versão da análise: ${version}. A referência é recalculada sempre que uma repetição é salva ou removida.`,
    empty: "Ainda não há referência para esta versão.",
    noPractices: "Nenhuma prática criada ainda.",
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
    nameLabel: "Seu nome",
    nameHint: "Aparece para os alunos como autor das suas práticas.",
  },
  quality: {
    notEvaluable:
      "Não conseguimos acompanhar suas mãos durante tempo suficiente para avaliar esta gravação.",
    retakeHint: "Grave de novo seguindo as dicas e escolha o novo vídeo.",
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
