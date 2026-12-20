import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import styles from './App.module.scss';

// Placeholder page (research R-18): proves the app loads the tokens, fonts and approved components
function App() {
  return (
    <main className={styles.Main}>
      <h1>
        <Logo title="Drozdimate" size="lg" />
      </h1>
      <Button>Get started</Button>
    </main>
  );
}

export default App;
