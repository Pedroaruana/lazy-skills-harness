# Política de segurança

## Versões com suporte

Somente a branch `main`.

## Como reportar

Não abra issue pública para vulnerabilidades. Use o relato privado do GitHub: aba Security do repositório, depois "Report a vulnerability". Inclua os passos para reproduzir, o impacto e a versão ou o commit afetado.

Resposta inicial em até 7 dias. Este é um projeto pessoal e de estudo, então não há prazo formal de correção.

## O que importa neste projeto

- `run_command` executa comandos no shell e só roda depois de confirmação humana. Qualquer forma de contornar essa confirmação conta como vulnerabilidade.
- `read_file` e `load_skill` não pedem confirmação, mas `read_file` deve ficar restrito à pasta de trabalho. Escape de diretório (`..`, caminhos absolutos, links simbólicos) conta como vulnerabilidade.
- O deploy público roda apenas em modo replay e não executa comandos de visitantes.
- Chaves de API ficam em `.env`, que nunca vai para o git. Se encontrar uma chave exposta no histórico, reporte.

## Fora do escopo

- Qualidade das respostas do modelo.
- Vulnerabilidades nas skills do ECC. Reporte ao projeto de origem: https://github.com/affaan-m/ECC
