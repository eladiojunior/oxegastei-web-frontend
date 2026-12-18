type LegalSection = { title: string; text: string }

export const legalDocuments = {
  'termos-de-uso': {
    title: 'Termos de uso',
    intro: 'O Oxe, Gastei! é uma ferramenta de organização financeira pessoal. Você pode usá-la para registrar receitas, despesas, contas e cartões e acompanhar as informações que cadastrar.',
    sections: [
      {
        title: 'Conta e acesso',
        text: 'Use um e-mail ao qual você tenha acesso e mantenha sua senha e seus códigos de acesso em sigilo. Se suspeitar de uso indevido da sua conta, procure o responsável pelo serviço.',
      },
      {
        title: 'Registros financeiros',
        text: 'Confira as informações antes de registrar, editar ou excluir lançamentos. As ações feitas no aplicativo atualizam seus registros de controle financeiro. Para pagar, receber ou alterar a situação de um cartão junto ao emissor, use os canais da instituição financeira.',
      },
      {
        title: 'Uso do serviço',
        text: 'Use o aplicativo para fins lícitos e respeite a privacidade e os direitos de outras pessoas. As informações exibidas ajudam a organizar suas finanças. Consulte um profissional habilitado quando precisar de orientação financeira, contábil ou jurídica.',
      },
      {
        title: 'Disponibilidade e alterações',
        text: 'O serviço pode passar por manutenção e receber alterações. A versão vigente dos termos e as atualizações serão disponibilizadas nesta página.',
      },
    ] satisfies LegalSection[],
  },
  'politica-de-privacidade': {
    title: 'Política de privacidade',
    intro: 'Esta política descreve como os dados são usados para oferecer o Oxe, Gastei! e manter o acesso à sua conta.',
    sections: [
      {
        title: 'Dados de cadastro, uso e acesso',
        text: 'Ao criar uma conta, você informa nome, e-mail e credenciais de acesso. O aplicativo também recebe os registros financeiros que você decide cadastrar, como receitas, despesas, contas e dados de cartões. O acesso pode gerar registros técnicos como endereço IP, canal de acesso, método de autenticação e data e hora do login.',
      },
      {
        title: 'Finalidades',
        text: 'Os dados são usados para autenticar você, enviar mensagens de ativação e códigos de acesso, disponibilizar seus registros financeiros e ajudar a manter a segurança e o funcionamento do serviço.',
      },
      {
        title: 'Preferência no navegador',
        text: 'Se você selecionar “Manter meu e-mail”, o endereço fica salvo naquele navegador para preencher o próximo login. Você pode desmarcar a opção ao entrar ou limpar os dados do site nas configurações do navegador.',
      },
      {
        title: 'Prestadores de serviço e retenção',
        text: 'Prestadores de hospedagem, armazenamento e envio de e-mail podem participar da operação do aplicativo. O tratamento e a retenção dos dados consideram as finalidades descritas nesta política e as obrigações legais aplicáveis.',
      },
      {
        title: 'Seus direitos e contato',
        text: 'Conforme a Lei Geral de Proteção de Dados (LGPD), você pode solicitar informações sobre o tratamento, acesso e correção de dados, além de exercer outros direitos previstos na lei. A identificação do responsável e o canal para solicitações serão informados na versão final desta política.',
      },
    ] satisfies LegalSection[],
  },
}

export type LegalDocument = keyof typeof legalDocuments
