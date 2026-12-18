import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { legalDocuments, type LegalDocument } from './legalDocuments'
import './legal.css'

const documentIds = Object.keys(legalDocuments) as LegalDocument[]

export function legalDocumentFromHash(hash: string) {
  return documentIds.find(id => hash === `#/${id}`)
}

export function LegalLinks() {
  return documentIds.map(id => <a key={id} href={`#/${id}`}>{legalDocuments[id].title}</a>)
}

export default function LegalPage({ id, onBack }: { id: LegalDocument; onBack?: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const legal = legalDocuments[id]

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${legal.title} | Oxe, Gastei!`
    heading.current?.focus()
    window.scrollTo(0, 0)
    return () => { document.title = previousTitle }
  }, [legal.title])

  return (
    <main className="legal-page">
      <header className="legal-header">
        <span className="legal-brand"><img src="/oxegastei-icon.svg" width="30" height="30" alt="" /> Oxe, Gastei!</span>
        {onBack
          ? <button className="legal-back" type="button" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /> Voltar</button>
          : <a className="legal-back" href="#"><ArrowLeft size={18} aria-hidden="true" /> Voltar ao app</a>}
      </header>
      <article className="panel legal-document" aria-labelledby="legal-title">
        <p className="legal-version">Versão preliminar</p>
        <h1 id="legal-title" ref={heading} tabIndex={-1}>{legal.title}</h1>
        <p>{legal.intro}</p>
        {legal.sections.map(section => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.text}</p>
          </section>
        ))}
      </article>
    </main>
  )
}
