import { Block, Run } from "@/components/Block";

export default function NotFound() {
  return (
    <Block cmd="cd this-page" title="404" now delay={150}>
      <p className="f1">cd: no such file or directory: this-page</p>
      <p className="faint">
        # 404. Try <Run c="ls">ls</Run>, <Run c="cd ~">cd ~</Run> or <Run c="help">help</Run>.
      </p>
    </Block>
  );
}
