import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { RemoteBranchesView } from "../shared/bindings/RemoteBranchesView";
import { Palette } from "../shared/ui/Palette";

export function CloneBranchPicker({
  remote,
  onPick,
  onClose,
}: {
  remote: RemoteBranchesView;
  onPick: (branch: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  const isDefault = (branch: string) => branch === remote.default;
  const options = [
    ...remote.branches.filter(isDefault),
    ...remote.branches.filter((branch) => !isDefault(branch)),
  ]
    .filter((branch) => branch.toLocaleLowerCase().includes(needle))
    .map((branch) => ({
      id: branch,
      label: branch,
      detail: isDefault(branch) ? t("welcome.defaultBranch") : undefined,
    }));

  return (
    <Palette
      label={t("welcome.branchToClone")}
      placeholder={t("welcome.branchToClone")}
      query={query}
      options={options}
      onQuery={setQuery}
      onPick={(option) => onPick(option.id)}
      onClose={onClose}
    />
  );
}
