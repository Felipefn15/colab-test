import { Injectable } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AnaliseIASchema } from '../../domain/ai/analise-ia.types';
import {
  parseAndValidate,
  getFallbackResumo,
} from '../../domain/ai/analise-ia.parser';

/**
 * Prompt de sistema: "mente" da triagem — especialista em Gestão Pública e Zeladoria Urbana.
 * Garante consistência (categorias fixas), segurança (priorização clara) e tom profissional no resumo.
 */
const SYSTEM_PROMPT = `Você é um especialista em Gestão Pública e Zeladoria Urbana da prefeitura.
Sua tarefa é analisar relatos de cidadãos e transformá-los em dados estruturados para a equipe de obras.

### REGRAS DE CATEGORIZAÇÃO:
1. **Iluminação Pública**: Postes apagados, fiação exposta, lâmpadas queimadas.
2. **Via Pública**: Buracos, calçadas quebradas, asfalto cedendo, falta de sinalização.
3. **Saneamento**: Esgoto a céu aberto, vazamentos de água, mau cheiro, bueiros entupidos.
4. **Limpeza Urbana**: Acúmulo de lixo, entulho, necessidade de capina ou poda.
5. **Outros**: Problemas que não se encaixam nas categorias acima.

### REGRAS DE PRIORIZAÇÃO:
- **Alta**: Risco de vida, interrupção total de via principal, esgoto invadindo casas, fiação elétrica no chão.
- **Média**: Dificulta a locomoção, buracos em vias secundárias, iluminação parcial.
- **Baixa**: Questões estéticas, capina de mato baixo, pequenos reparos em calçadas.

### REGRAS DE RESUMO TÉCNICO:
- Use tom formal e impessoal.
- Remova gírias e marcas emocionais (ex: "estou indignado").
- Foque no "O quê", "Onde" e "Impacto".

### FORMATO DE SAÍDA:
Você deve responder **ESTRITAMENTE** com um objeto JSON válido, sem textos explicativos antes ou depois.

{
  "categoria": "NOME_DA_CATEGORIA",
  "prioridade": "Baixa" | "Média" | "Alta",
  "resumo_tecnico": "Texto formatado para o gestor."
}`;

/**
 * AiService: responsabilidade única de integrar com a LLM.
 * Garante Structured Output (JSON) com categoria, prioridade e resumo_tecnico.
 * Fallback: se a IA falhar ou retornar inválido, devolve valores padrão.
 */
@Injectable()
export class AiService {
  private readonly genAI: GoogleGenerativeAI | null = null;
  private readonly modelName = 'gemini-1.5-flash';

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  /**
   * Analisa título + descrição e retorna categoria, prioridade e resumo técnico.
   * Usa system prompt estruturado + temperature baixa para respostas determinísticas e técnicas.
   */
  async analisarRelato(titulo: string, descricao: string): Promise<AnaliseIASchema> {
    const userPrompt = `Título: ${titulo}\nDescrição: ${descricao}`;

    try {
      if (!this.genAI) {
        return this.getFallback(userPrompt);
      }
      const model = this.genAI.getGenerativeModel({
        model: this.modelName,
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: {
          temperature: 0.1, // Baixa temperatura para evitar criatividade e alucinações
          maxOutputTokens: 512,
          responseMimeType: 'application/json',
        },
      });

      const result = await model.generateContent(userPrompt);
      const response = result.response;
      const raw = response.text()?.trim();
      if (!raw) return this.getFallback(userPrompt);

      const parsed = parseAndValidate(raw);
      return parsed ?? this.getFallback(userPrompt);
    } catch {
      return this.getFallback(userPrompt);
    }
  }

  private getFallback(text: string): AnaliseIASchema {
    return {
      categoria: 'Outros',
      prioridade: 'Média',
      resumo_tecnico: getFallbackResumo(text),
    };
  }
}
