(() => {
  const root = document.querySelector('#p3-architecture');
  if (!root || root.dataset.initialized === 'true') return;
  root.dataset.initialized = 'true';

  const steps = [
    ['GitHub stores the source', 'Application code and workflow configuration are maintained in version control.'],
    ['GitHub Actions validates and builds', 'The workflow validates the Kubernetes and Helm configuration, builds the container image and publishes it to GHCR.'],
    ['Docker packages the application', 'The application is built into a container image for consistent deployment.'],
    ['GHCR stores the image', 'GitHub Container Registry hosts the published image, tagged with the source commit.'],
    ['GitOps configuration records the image', 'The desired image reference is updated in the GitOps configuration repository.'],
    ['Argo CD reconciles the desired state', 'Argo CD watches the GitOps configuration and controls application deployment to Kubernetes.'],
    ['AKS provides the Kubernetes environment', 'The managed Kubernetes cluster is the target environment for the workloads.'],
    ['Kubernetes runs the workloads', 'Deployments, Services and Horizontal Pod Autoscaling define application runtime and scaling.'],
    ['Prometheus collects metrics', 'Prometheus gathers metrics exposed by the Kubernetes platform and workloads.'],
    ['Grafana presents observability data', 'Grafana dashboards provide a view of collected platform and workload metrics.']
  ];
  const nodes = [...root.querySelectorAll('[data-p3-node]')];
  const arrows = [...root.querySelectorAll('.p3-arrow')];
  const stages = [...root.querySelectorAll('[data-p3-stage]')];
  const title = root.querySelector('#p3-detail-title');
  const copy = root.querySelector('#p3-detail-copy');
  const counter = root.querySelector('#p3-counter');
  const pause = root.querySelector('#p3-pause');
  const replay = root.querySelector('#p3-replay');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let index = 0, timer = null, paused = reducedMotion;
  const interval = 1900;

  function render() {
    nodes.forEach((node, i) => {
      node.classList.toggle('is-current', i === index);
      node.classList.toggle('is-done', i < index);
    });
    arrows.forEach((arrow, i) => arrow.classList.toggle('is-lit', i < index));
    const stageIndex = index < 2 ? 0 : index < 4 ? 1 : index < 6 ? 2 : 3;
    stages.forEach((stage, i) => {
      stage.classList.toggle('is-active', i === stageIndex);
      stage.classList.toggle('is-done', i < stageIndex);
    });
    title.textContent = steps[index][0];
    copy.textContent = steps[index][1];
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  function start() {
    stop();
    if (paused) return;
    timer = setInterval(() => { index = (index + 1) % steps.length; render(); }, interval);
  }
  function setPaused(value) {
    paused = value;
    pause.textContent = paused ? '▶ Resume' : 'Ⅱ Pause';
    pause.setAttribute('aria-pressed', String(paused));
    start();
  }
  pause.addEventListener('click', () => setPaused(!paused));
  replay.addEventListener('click', () => { index = 0; render(); setPaused(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  render();
  if (reducedMotion) { pause.textContent = '▶ Play'; pause.setAttribute('aria-pressed', 'true'); }
  else start();
})();
