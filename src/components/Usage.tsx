import { lang, t, type Lang } from '../i18n';
import { choiceKey, chooseUsage } from '../usage';
import { useLocal } from '../store';
import { Sheet } from './Sheet';

const copy:Record<Lang,[string,string,string,string]> = {
 en:['Share feature usage?', 'Help improve MyoForge. Send the developer counts of tabs and tools used, app build and platform up to once a day. No workout details or permanent ID. Optional. Turn off in Settings to stop and clear unsent reports.', 'Share counts','No thanks'],
 es:['¿Compartir el uso de funciones?', 'Para mejorar MyoForge, envía al desarrollador recuentos de pestañas y herramientas usadas, versión y plataforma hasta una vez al día. Sin datos de entrenamiento ni ID permanente. Es opcional. Desactívalo en Ajustes para detener los envíos y borrar los pendientes.','Compartir','No, gracias'],
 pt:['Compartilhar o uso de recursos?', 'Para melhorar o MyoForge, envie ao desenvolvedor contagens de abas e ferramentas usadas, versão e plataforma até uma vez por dia. Sem dados de treino ou ID permanente. Opcional. Desative nos ajustes para parar e apagar os envios pendentes.','Compartilhar','Não, obrigado'],
 fr:['Partager les statistiques d’utilisation ?', 'Pour améliorer MyoForge, envoyez au développeur le nombre d’utilisations des onglets et outils, la version et la plateforme au maximum une fois par jour. Aucun détail sportif ni identifiant permanent. Désactivez cette option dans Réglages pour arrêter et effacer les envois en attente.','Partager','Non merci'],
 de:['Nutzungsdaten teilen?', 'Zur Verbesserung von MyoForge erhält der Entwickler höchstens einmal täglich die Anzahl der Aufrufe von Tabs und Tools, App-Version und Plattform. Keine Trainingsdetails oder dauerhafte ID. In den Einstellungen jederzeit abschaltbar. Ungesendete Berichte werden dabei gelöscht.','Teilen','Nein danke'],
 it:['Condividere i dati di utilizzo?', 'Per migliorare MyoForge, invia allo sviluppatore i conteggi di schede e strumenti usati, versione e piattaforma al massimo una volta al giorno. Nessun dettaglio degli allenamenti o ID permanente. Disattiva in Impostazioni per interrompere ed eliminare gli invii in sospeso.','Condividi','No grazie'],
 ru:['Делиться статистикой?', 'Для улучшения MyoForge разработчик будет получать число открытий вкладок и инструментов, версию и платформу не чаще раза в день. Без данных тренировок и постоянного ID. Отключите в настройках, чтобы прекратить отправку и удалить неотправленные отчёты.','Делиться','Нет, спасибо'],
 zh:['分享功能使用统计？','为改进 MyoForge，每天最多向开发者发送一次标签页和工具的使用次数、应用版本及平台。不含训练详情或永久标识符。可在设置中关闭并清除未发送的报告。','分享统计','不用了'],
 ja:['機能の利用状況を共有しますか？','MyoForge の改善のため、タブやツールの利用回数、アプリのバージョンとプラットフォームを最大1日1回開発者に送信します。トレーニングの詳細や永続IDは含みません。設定でいつでも停止し、未送信のレポートを削除できます。','共有する','共有しない'],
 ko:['기능 사용 통계를 공유할까요?', 'MyoForge 개선을 위해 탭 및 도구 사용 횟수, 앱 버전과 플랫폼을 하루 최대 한 번 개발자에게 보냅니다. 운동 세부 정보나 영구 ID는 포함되지 않습니다. 설정에서 끄면 전송이 중지되고 미전송 보고서가 삭제됩니다.','공유','거절'],
 vi:['Chia sẻ số liệu sử dụng?', 'Để cải thiện MyoForge, gửi số lượt dùng các tab và công cụ, phiên bản và nền tảng cho nhà phát triển tối đa mỗi ngày một lần. Không có chi tiết tập luyện hay ID cố định. Tắt trong Cài đặt để dừng và xóa báo cáo chưa gửi.','Chia sẻ','Không, cảm ơn'],
 hi:['फ़ीचर के इस्तेमाल के आँकड़े साझा करें?', 'MyoForge को बेहतर बनाने के लिए दिन में अधिकतम एक बार डेवलपर को टैब और टूल के उपयोग की संख्या, ऐप संस्करण और प्लेटफ़ॉर्म भेजें। वर्कआउट का विवरण या स्थायी आईडी शामिल नहीं है। सेटिंग्स में बंद करने पर भेजना रुक जाएगा और लंबित रिपोर्ट मिट जाएँगी।','साझा करें','नहीं, धन्यवाद'],
 tl:['Ibahagi ang paggamit ng mga feature?', 'Para mapahusay ang MyoForge, ipadala sa developer ang bilang ng paggamit ng mga tab at tool, bersyon at platform hanggang isang beses sa isang araw. Walang detalye ng ehersisyo o permanenteng ID. I-off sa Settings para ihinto at burahin ang mga nakabinbing ulat.','Ibahagi','Huwag']
};
export function Usage({prompt=false}:{prompt?:boolean}) {
  const [value] = useLocal<boolean|null>(choiceKey,null);
  const [title,description,yes,no] = copy[lang];
  const policy = 'https://dobbinsalex9405.github.io/workout-app/privacy'+(lang==='es'?'-es':'')+'.html';
  const body = <>
    <p className="muted sm">{description}</p>
    <a href={policy} style={{color:'var(--accent)',fontSize:14}} target="_blank" rel="noopener noreferrer">{lang==='es'?'Política de privacidad':'Privacy policy'}</a>
    <div className="row-gap" style={{display:'flex',marginTop:14}}>
      {[false,true].map(on=><button key={String(on)} style={{flex:1,whiteSpace:'normal',minHeight:46,height:'auto',padding:10}}
        className={'btn '+(!prompt && on===(value===true)?'primary':'secondary')}
        aria-pressed={prompt?undefined:on===(value===true)}
        onClick={()=>chooseUsage(on)}>{prompt?(on?yes:no):t(on?'On':'Off')}</button>)}
    </div>
  </>;
  if(prompt) return value === null ? <Sheet title={title} onClose={()=>chooseUsage(false)}>{body}</Sheet> : null;
  return <section className="card"><span className="label">{title}</span>{body}</section>;
}
