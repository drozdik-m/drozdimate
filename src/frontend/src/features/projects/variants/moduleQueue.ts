import { sendAddModule, sendDescribeModule, sendMoveModule, sendRecolorModule, sendRenameModule } from '../api/variantRequests';
import { moduleNameSchema } from '../schemas';
import type { ChooseOperation, EditOperation } from '../textList/pendingTexts';
import { TextListQueue, type TextListWords } from '../textList/textListQueue';
import type { ModuleColor } from './moduleColors';
import type { ModuleItem } from './moduleItem';
import { moduleRules, type ModuleListTypes } from './pendingModules';
import { refusalMessage } from './variantMessages';

/** The changes of one project's modules, whose names are the texts of the list (018 research R-10) */
export class ModuleQueue extends TextListQueue<ModuleListTypes> {
  protected readonly texts: TextListWords = {
    noun: 'module',
    choices: { color: 'color' },
    gone: 'This module was deleted by someone else.',
    restorePlaceGone: 'The project no longer exists.',
    changedCodes: ['ModuleChanged'],
    refusal: refusalMessage,
  };
  protected readonly rules = moduleRules;

  /** Only its length. The input knows the other names, and the server has the last word */
  protected problemOf(name: string) {
    return moduleNameSchema([]).safeParse(name).error?.issues[0]?.message;
  }

  // ---- Changes, called by the page

  recolor(key: string, color: ModuleColor) {
    this.choose(key, 'color', { color });
  }

  protected copyValues(newKey: string, { color }: ModuleItem) {
    this.recolor(newKey, color);
  }

  // ---- Sending

  protected async sendAdd(operationId: string, _group: undefined, names: readonly string[]) {
    // The page adds them one by one
    return [await sendAddModule(this.options.projectId, operationId, names[0])];
  }

  protected sendContent(
    operationId: string,
    moduleId: string,
    { change: { text, description, color } }: EditOperation<ModuleListTypes> | ChooseOperation<ModuleListTypes>,
    version: string,
  ) {
    const { projectId } = this.options;
    if (text !== undefined) {
      return sendRenameModule(projectId, operationId, moduleId, text, version);
    }
    if (description !== undefined) {
      return sendDescribeModule(projectId, operationId, moduleId, { description, version });
    }
    if (color !== undefined) {
      return sendRecolorModule(projectId, operationId, moduleId, { color, version });
    }
    throw new Error('Nothing of the module changes.');
  }

  protected sendMove(operationId: string, moduleId: string, _group: undefined, afterModuleId: string | null) {
    return sendMoveModule(this.options.projectId, operationId, moduleId, { afterModuleId });
  }
}
