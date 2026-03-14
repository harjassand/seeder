import type { Lesson } from '../lib/types'

type VocabularyCardsProps = {
  vocabulary: Lesson['vocabulary']
}

export function VocabularyCards({ vocabulary }: VocabularyCardsProps) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">3. Vocabulary</span>
          <h2>Three quick concept cards.</h2>
        </div>
      </div>

      <div className="vocabulary-grid">
        {vocabulary.map((item) => (
          <article className="vocabulary-card" key={item.word}>
            <span className="vocabulary-card__word">{item.word}</span>
            <p>{item.definition}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
