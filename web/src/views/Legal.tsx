import type { ReactNode } from 'react'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mb-8">
    <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">{title}</h2>
    <div className="space-y-3 text-sm text-soft">{children}</div>
  </section>
)

const Items = ({ children }: { children: ReactNode }) => <ul className="list-none space-y-2 p-0">{children}</ul>

const Item = ({ children }: { children: ReactNode }) => (
  <li className="grid grid-cols-[1.25rem_minmax(0,1fr)]">
    <span className="text-bright" aria-hidden="true">
      -
    </span>
    <span>{children}</span>
  </li>
)

const Key = ({ children }: { children: ReactNode }) => <span className="text-bright">{children}</span>

export const Legal = () => (
  <article aria-label="Privacidade e termos de uso">
    <h1 className="m-0 mb-1 text-lg font-bold text-bright">privacidade e termos de uso</h1>
    <p className="m-0 mb-8 text-xs text-mute">última atualização: 01/01/2027</p>

    <Section title="resumo">
      <p>
        lazy-skills-harness é um projeto de estudo e portfólio, mantido por Pedro Aruanã. O site não tem cadastro, não
        usa cookies, não usa analytics e não carrega nada de terceiros no seu navegador: até a fonte é servida pelo
        próprio site.
      </p>
    </Section>

    <Section title="o que fica no seu navegador">
      <p>
        duas chaves em <Key>sessionStorage</Key>, que somem quando você fecha a aba:
      </p>
      <Items>
        <Item>
          <Key>lastRunId</Key>: o id da última run, para as telas Skills e Contexto mostrarem o que foi carregado.
        </Item>
        <Item>
          <Key>booted</Key>: se a animação de inicialização do terminal já rodou nesta sessão.
        </Item>
      </Items>
      <p>
        elas são necessárias para o funcionamento e não identificam você. Como não há cookies nem rastreamento, não há
        banner de consentimento.
      </p>
    </Section>

    <Section title="o que acontece com o que você digita">
      <Items>
        <Item>
          <Key>modo replay</Key> (o do site público): o servidor só reexecuta uma run gravada. O texto que você digita
          não é processado nem gravado. Com o modo live desativado, ele nem sai do navegador.
        </Item>
        <Item>
          <Key>modo live</Key> (só quando quem hospeda ativa): o texto da tarefa e os resultados das ferramentas vão
          para o modelo de linguagem configurado por quem hospeda. Por padrão é um Ollama na própria máquina, mas pode
          ser um serviço de terceiros, com a política de privacidade dele.
        </Item>
        <Item>
          no modo live, cada run é gravada em um arquivo no servidor com as respostas do modelo, as chamadas de
          ferramenta e os resultados. O texto da tarefa em si não é gravado, mas os resultados podem conter o que um
          arquivo ou comando devolveu. Não há exclusão automática: quem hospeda apaga os arquivos.
        </Item>
      </Items>
      <p>não digite senhas, chaves de API, documentos nem dados pessoais de outras pessoas.</p>
    </Section>

    <Section title="registros de acesso">
      <p>
        a hospedagem do site pode registrar endereço IP e horário de acesso nos próprios logs. O projeto não lê, não
        guarda nem usa esses registros.
      </p>
    </Section>

    <Section title="lgpd">
      <p>
        o projeto não coleta dados pessoais por conta própria. O pouco que existe está descrito acima: as duas chaves do
        navegador, o texto enviado ao modelo no modo live e as runs gravadas no servidor.
      </p>
      <p>
        pedidos de acesso, correção ou exclusão de dados podem ser feitos abrindo uma issue no repositório do projeto no
        GitHub. Quem hospeda uma cópia própria é o responsável pelos dados dessa cópia.
      </p>
    </Section>

    <Section title="termos de uso">
      <Items>
        <Item>
          o projeto é oferecido como está, sem garantia, sob a licença MIT. Não é um produto comercial e não é
          equivalente ao Claude Code.
        </Item>
        <Item>as respostas do modelo podem estar erradas. Revise antes de usar qualquer resultado.</Item>
        <Item>
          o <Key>run_command</Key> executa comandos na máquina de quem hospeda, sempre depois de uma confirmação humana.
          Negue o que você não entender e não use o modo live num servidor com dados que você não quer expor.
        </Item>
        <Item>
          as skills são do Everything Claude Code (ECC), distribuído sob a licença MIT por seus autores. Este projeto
          não as inclui, com exceção do texto de uma delas dentro da gravação do modo replay, que acompanha a licença do
          ECC.
        </Item>
        <Item>
          não tente contornar a confirmação de comandos nem sair da pasta de trabalho. Se achar uma falha, reporte pelo
          relato privado de segurança do repositório.
        </Item>
        <Item>este texto pode mudar. A data da última atualização fica no topo.</Item>
      </Items>
    </Section>
  </article>
)
