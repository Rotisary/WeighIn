from common.exceptions import WorkflowError

from .models import User


def deactivate_user(*, user: User, actor: User) -> User:
    if user.pk == actor.pk:
        raise WorkflowError("You cannot deactivate your own account.")

    if user.is_active:
        user.is_active = False
        user.save(update_fields=["is_active", "updated_at"])
    return user
