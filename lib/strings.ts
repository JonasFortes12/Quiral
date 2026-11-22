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
