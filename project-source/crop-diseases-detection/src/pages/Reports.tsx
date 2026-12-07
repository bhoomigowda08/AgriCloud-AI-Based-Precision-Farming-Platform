import { useNavigate } from 'react-router-dom';
import { FileText, ScanLine, Download, Printer, CheckCircle2, AlertTriangle } from 'lucide-react';
import WorkspaceLayout from '../components/WorkspaceLayout';
import { useFarm, type ScanRecord } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';

const Reports = () => {
  const navigate = useNavigate();
  const { scanHistory } = useFarm();
  const { t } = useLanguage();

  const defaultSamples: ScanRecord[] = [
    {
      id: 'rep-2851',
      scanNumber: 2851,
      crop: 'Onion',
      disease: 'Purple Blotch',
      confidence: 0.94,
      isHealthy: false,
      severityTier: 'Moderate',
      affectedPct: 24,
      fieldSector: 'Plot C · East Block',
      timestamp: 'Today, 09:50 AM',
      image: '',
    },
    {
      id: 'rep-2841',
      scanNumber: 2841,
      crop: 'Tomato',
      disease: 'Early Blight',
      confidence: 0.924,
      isHealthy: false,
      severityTier: 'Moderate',
      affectedPct: 28,
      fieldSector: 'Plot B · Main Bed',
      timestamp: 'Today, 10:15 AM',
      image: '',
    },
    {
      id: 'rep-2839',
      scanNumber: 2839,
      crop: 'Dragon Fruit',
      disease: 'Healthy Fruit',
      confidence: 0.96,
      isHealthy: true,
      severityTier: 'Healthy',
      affectedPct: 0,
      fieldSector: 'Plot D · Trellis Row',
      timestamp: 'Yesterday, 05:20 PM',
      image: '',
    },
  ];

  const rows: ScanRecord[] = scanHistory.length > 0 ? [...scanHistory, ...defaultSamples] : defaultSamples;

  const exportCsv = () => {
    const header = 'Scan ID,Crop,Condition,Confidence (%),Severity,Affected Area (%),Farm Plot,Time\n';
    const body = rows
      .map(
        (r) =>
          `#${r.scanNumber},"${r.crop}","${r.disease}",${(r.confidence * 100).toFixed(1)},${r.severityTier},${r.affectedPct}%,"${r.fieldSector}","${r.timestamp}"`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AgriCloud_Crop_Reports.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <WorkspaceLayout title={t('pageTitleReports')}>
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">{t('savedDiagnosesTitle')}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('savedDiagnosesSub')}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => window.print()}
              className="h-9 px-3 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Printer size={14} /> {t('printSavePdfBtn')}
            </button>
            <button
              onClick={exportCsv}
              className="h-9 px-3 bg-[#15803d] hover:bg-[#166534] text-white rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Download size={14} /> {t('exportCsvBtn')}
            </button>
          </div>
        </div>

        <div className="saas-card overflow-hidden">
          {/* Mobile Diagnosis Cards */}
          <div className="sm:hidden divide-y divide-slate-100">
            {rows.map((item) => {
              const hasFullResult = Boolean(item.result && item.image);
              return (
                <div
                  key={`m-${item.id}`}
                  onClick={() => {
                    if (hasFullResult) {
                      navigate('/result', {
                        state: {
                          result: item.result,
                          image: item.image,
                          scanNumber: item.scanNumber,
                          fieldSector: item.fieldSector,
                          timestamp: item.timestamp,
                        },
                      });
                    }
                  }}
                  className={`p-3.5 space-y-1.5 hover:bg-emerald-50/40 ${hasFullResult ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-500 tabular-nums">#{item.scanNumber} · {item.timestamp}</p>
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {item.crop} — {item.disease}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border flex-shrink-0 ${
                        item.isHealthy
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {item.isHealthy ? <CheckCircle2 size={10} /> : <AlertTriangle size={10} />}
                      {item.severityTier}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span className="truncate">{item.fieldSector}</span>
                    <span className="font-semibold text-slate-800 flex-shrink-0">
                      {(item.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#f6f8f6] border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">{t('thScanNo')}</th>
                  <th className="py-3 px-4">{t('thCrop')}</th>
                  <th className="py-3 px-4">{t('thCondition')}</th>
                  <th className="py-3 px-4">{t('thConfidence')}</th>
                  <th className="py-3 px-4">{t('thSeverity')}</th>
                  <th className="py-3 px-4">{t('thLocation')}</th>
                  <th className="py-3 px-4 text-right">{t('thTime')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((item) => {
                  const hasFullResult = Boolean(item.result && item.image);
                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        if (hasFullResult) {
                          navigate('/result', {
                            state: {
                              result: item.result,
                              image: item.image,
                              scanNumber: item.scanNumber,
                              fieldSector: item.fieldSector,
                              timestamp: item.timestamp,
                            },
                          });
                        }
                      }}
                      className={`hover:bg-emerald-50/40 transition-colors ${hasFullResult ? 'cursor-pointer' : ''}`}
                    >
                      <td className="py-3.5 px-4 font-semibold text-slate-700 inline-flex items-center gap-1.5 tabular-nums">
                        <FileText size={13} className="text-[#15803d]" />#{item.scanNumber}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">{item.crop}</td>
                      <td className="py-3.5 px-4 text-slate-700">{item.disease}</td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 tabular-nums">
                        {(item.confidence * 100).toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            item.isHealthy
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {item.isHealthy ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                          {item.severityTier}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{item.fieldSector}</td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums">{item.timestamp}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="saas-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            {t('anotherScanPrompt')}
          </p>
          <button
            onClick={() => navigate('/home')}
            className="h-9 px-4 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <ScanLine size={14} /> {t('newCropScanBtn')}
          </button>
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default Reports;
