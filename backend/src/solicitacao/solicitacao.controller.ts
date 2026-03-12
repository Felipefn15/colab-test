import { Body, Controller, Get, Post, HttpCode, HttpStatus } from '@nestjs/common';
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
}
