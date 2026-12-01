import { Step, Steps } from "@/registry/ui/base/steps";

const frame = "flex justify-center p-10";

export function StepsDemo() {
  return (
    <div className={frame}>
      <Steps className="w-full max-w-96">
        <Step>
          <p className="text-[13px] font-medium">Install the package</p>
          <p className="text-muted-foreground mt-1 text-[13px]">
            One command adds the runtime and the styles.
          </p>
        </Step>
        <Step>
          <p className="text-[13px] font-medium">Wrap your app</p>
          <p className="text-muted-foreground mt-1 text-[13px]">
            The provider carries the thread state.
          </p>
        </Step>
        <Step>
          <p className="text-[13px] font-medium">Send a message</p>
          <p className="text-muted-foreground mt-1 text-[13px]">
            The thread streams from your backend.
          </p>
        </Step>
      </Steps>
    </div>
  );
}
