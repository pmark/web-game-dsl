interface StateMachineProps {
  id: string;
  onWillEnterState?: () => void;
  onDidEnterState?: () => void;
  onWillExitState?: () => void;
  onDidExitState?: () => void;
  children?: unknown;
}

export const StateMachine = ({
  id,
  onWillEnterState,
  onDidEnterState,
  onWillExitState,
  onDidExitState,
  children
}: StateMachineProps) => {
  // Implementation details here
  return children;
};

interface StateProps {
  id: string;
  sceneId: string;
  uiId: string;
  onWillEnter?: () => void;
  onDidEnter?: () => void;
  onWillExit?: () => void;
  onDidExit?: () => void;
}

export const State = ({
  id,
  sceneId,
  uiId,
  onWillEnter,
  onDidEnter,
  onWillExit,
  onDidExit
}: StateProps) => {
  // Implementation details here
  return null;  // As it doesn't need to render anything itself
};

