import { TopBar } from './frame/TopBar'
import { Footer } from './frame/Footer'

export default function App() {
  return (
    <>
      <TopBar />
      <main className="deck-placeholder" />
      <Footer onReplay={() => {}} />
    </>
  )
}
