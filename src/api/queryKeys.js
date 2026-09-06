export const queryKeys = {
  groups: ['groups'],
  group: id => ['groups', id],
  members: groupId => ['groups', groupId, 'members'],
  tasks: groupId => ['groups', groupId, 'tasks'],
  task: (groupId, id) => ['groups', groupId, 'tasks', id],
}
