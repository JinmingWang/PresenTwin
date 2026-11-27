function editProjectDetails(project) {
  const id = project.id;
  showDialog(
    L('Edit project details', '编辑项目信息'),
    `
    <form class="project-details">
      <label class="field">${L('Project title', '项目标题')}<input required name="title" value="${safe(project.title)}"></label>
      <label class="field">${L('Description', '简介')}<textarea name="description">${safe(project.description)}</textarea></label>
      <div class="dialog-actions"><button type="button" class="btn" data-close>${L('Cancel', '取消')}</button><button class="btn primary" type="submit">${L('Save changes', '保存更改')}</button></div>
    </form>`
  );
  const form = dialog.querySelector('form');
  form.onsubmit = guard(async (e) => {
    e.preventDefault();
    const title = form.elements.title.value.trim();
    const description = form.elements.description.value.trim();
    if (!title) throw Error(L('Enter a project title.', '请输入项目标题。'));
    await changeProject(db, id, (row) => {
      row.title = title;
      row.description = description;
    });
    dialog.close();
    await refresh();
    renderLibrary();
  });
}
