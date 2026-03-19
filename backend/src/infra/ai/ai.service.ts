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
  private readonly geminiModel = 'gemini-2.5-flash-lite';
  private readonly groqApiKey: string | null = null;
  private readonly groqModel = 'llama-3.1-8b-instant';
  private readonly groqTimeoutMs = 12_000;

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      this.genAI = new GoogleGenerativeAI(apiKey);
      console.log('[AiService] Gemini API configurada (modelo: gemini-2.5-flash-lite).');
    } else {
      console.warn('[AiService] GEMINI_API_KEY não definida.');
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (groqKey) {
      this.groqApiKey = groqKey;
      console.log('[AiService] Groq API configurada (modelo: llama-3.1-8b-instant).');
    } else {
      console.warn('[AiService] GROQ_API_KEY não definida.');
    }

    if (!this.genAI && !this.groqApiKey) {
      console.warn('[AiService] Nenhum provedor de IA configurado; usando fallback local.');
    }
  }

  /**
   * Analisa título + descrição e retorna categoria, prioridade e resumo técnico.
   * Usa system prompt estruturado + temperature baixa para respostas determinísticas e técnicas.
   */
  async analisarRelato(titulo: string, descricao: string): Promise<AnaliseIASchema> {
    const userPrompt = `Título: ${titulo}\nDescrição: ${descricao}`;

    // 1) Tenta Gemini
    if (this.genAI) {
      console.log('[AiService] Tentando análise via Gemini...');
      const gemini = await this.tryGemini(userPrompt);
      if (gemini) return gemini;
    }

    // 2) Fallback de provedor: Groq
    if (this.groqApiKey) {
      console.log('[AiService] Tentando análise via Groq...');
      const groq = await this.tryGroq(userPrompt);
      if (groq) {
        console.log('[AiService] Análise via Groq OK.');
        return groq;
      }
    }

    // 3) Fallback local
    this.logFallback('nenhum provedor retornou análise válida');
    return this.getFallback(userPrompt);
  }

  private async tryGemini(userPrompt: string): Promise<AnaliseIASchema | null> {
    try {
      if (!this.genAI) return null;
      const model = this.genAI.getGenerativeModel({
        model: this.geminiModel,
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
      if (!raw) {
        this.logProviderError('Gemini', 'resposta vazia');
        return null;
      }

      const parsed = parseAndValidate(raw);
      if (!parsed) {
        this.logProviderError('Gemini', 'JSON inválido');
        return null;
      }
      console.log('[AiService] Análise via Gemini OK.');
      return parsed;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logProviderError('Gemini', msg);
      return null;
    }
  }

  private async tryGroq(userPrompt: string): Promise<AnaliseIASchema | null> {
    try {
      if (!this.groqApiKey) return null;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.groqTimeoutMs);

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.groqApiKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.groqModel,
          temperature: 0.1,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
        }),
      });
      clearTimeout(timeout);

      if (!response.ok) {
        const text = await response.text().catch(() => '');
        this.logProviderError('Groq', `${response.status} ${response.statusText} ${text}`.trim());
        return null;
      }

      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const raw = json.choices?.[0]?.message?.content?.trim();
      if (!raw) {
        this.logProviderError('Groq', 'resposta vazia');
        return null;
      }

      const parsed = parseAndValidate(raw);
      if (!parsed) {
        this.logProviderError('Groq', 'JSON inválido');
        return null;
      }

      return parsed;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logProviderError('Groq', msg);
      return null;
    }
  }

  private logProviderError(provider: 'Gemini' | 'Groq', reason: string): void {
    console.warn(`[AiService] ${provider} falhou: ${reason}`);
  }

  private logFallback(reason: string): void {
    console.warn(`[AiService] Usando fallback: ${reason}`);
  }

  private getFallback(text: string): AnaliseIASchema {
    return {
      categoria: 'Outros',
      prioridade: 'Média',
      resumo_tecnico: getFallbackResumo(text),
    };
  }
}
