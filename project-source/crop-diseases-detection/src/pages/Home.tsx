import WorkspaceLayout from '../components/WorkspaceLayout';
import CameraCapture from '../components/CameraCapture';
import { useLanguage } from '../context/LanguageContext';

const Home = () => {
  const { t } = useLanguage();
  return (
    <WorkspaceLayout title={t('pageTitleScan')}>
      <CameraCapture />
    </WorkspaceLayout>
  );
};

export default Home;
