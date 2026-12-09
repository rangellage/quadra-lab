# Quadra Lab — protótipo

App web de análise de golpes de tênis com IA de pose (MediaPipe Pose Landmarker 1.2.3, roda 100% no aparelho).

Foco: jogo individual, a IA no papel de professor (sem a parte social de marcar jogos).

## Abas
- **Perfil** — nome, mão, backhand, experiência, objetivo; nível estimado pela IA
- **Espelho** — aluno + data da aula, grava/escolhe um ou vários vídeos do mesmo treino (viram uma sessão e um relatório só), relatório do professor em PDF, golpe a golpe em câmera lenta
- **Celular** — instala na tela inicial (manifest + ícone P Castelli), guarda a IA no aparelho (sw.js), mantém a tela ligada durante a análise, aceita vídeo em pé; funciona sem internet depois da 1ª abertura (IA, gerador de PDF em lib/ e fontes ficam no aparelho); fluxo principal: gravar na câmera do celular e escolher da galeria
- **Evolução** — nota técnica e velocidade por sessão, primeira × mais recente
- **Treinos** — exercícios montados a partir dos pontos fracos que mais se repetem, com check de feito

## Arquivos
- `index.html` — interface das 4 abas
- `analysis.js` — motor de análise: detecção de golpes, classificação (forehand, backhand, saque, voleio, 2 mãos) e métricas
- `vision_bundle.mjs`, `wasm/`, `pose_landmarker_full.task` — IA de pose (Google MediaPipe, Apache 2.0)

## Rodar
```
python -m http.server 8765
```
Abrir `http://<ip-do-pc>:8765/app/` no celular (mesma rede Wi-Fi).

## Caminho até a loja
1. Validar com vídeos reais de treino e calibrar as faixas de `REF` em `analysis.js`.
2. Empacotar com Capacitor (mesmo código → app iOS e Android) e trocar o upload de vídeo pela câmera ao vivo.
3. Rastreamento da bola e da quadra (modelo YOLO treinado em tênis) para velocidade da bola, dentro/fora e placar — o que diferencia o SwingVision.
4. Treinador com LLM (Claude) recebendo as métricas e escrevendo o relatório; conta de usuário e histórico na nuvem.
5. Publicar: Apple Developer (US$ 99/ano) e Google Play (US$ 25 uma vez).
- **Análise v2 (09/12/2026)** — reconhece forehand/backhand pela terminação do golpe (funciona filmando de costas; corrige a troca esquerda/direita da IA), não mostra mais km/h, relatório com fotos do vídeo (esqueleto) e vídeos curtos: de cada golpe e resumo do treino (gravados no próprio celular, mp4)
