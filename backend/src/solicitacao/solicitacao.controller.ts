import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { SolicitacaoService } from '../application/solicitacao.service';
import { createSolicitacaoSchema, type CreateSolicitacaoDto } from '../application/dto/create-solicitacao.dto';

/**
 * Controller: expõe endpoints REST; valida entrada com Zod e delega ao Service.
 */
@Controller('solicitacoes')
export class SolicitacaoController {
  constructor(private readonly solicitacaoService: SolicitacaoService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() body: unknown) {
    const dto = createSolicitacaoSchema.parse(body) as CreateSolicitacaoDto;
    return this.solicitacaoService.criar(dto);
  }

  @Get()
  async list() {
    return this.solicitacaoService.listar();
  }

  @Patch(':id/reprocessar')
  async reprocessar(@Param('id') id: string) {
    try {
      return await this.solicitacaoService.reprocessar(id);
    } catch (e) {
      if (e instanceof Error && e.message === 'Solicitação não encontrada') {
        throw new NotFoundException(e.message);
      }
      throw e;
    }
  }
}
