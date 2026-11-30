from getpass import getpass
from werkzeug.security import generate_password_hash
from app import create_app
from app.extensions import db
from app.models import User

app = create_app()

with app.app_context():
    user = User.query.filter_by(email="sai@gmail.com").first()

    if not user:
        print("Manager account not found.")
    else:
        print("Account:", user.email)
        print("Role:", user.role)
        print("Active:", user.is_active)

        new_password = getpass("Enter a new password: ")

        if len(new_password) < 8:
            print("Password must contain at least 8 characters.")
        else:
            user.password_hash = generate_password_hash(new_password)
            db.session.commit()
            print("Manager password reset successfully.")
