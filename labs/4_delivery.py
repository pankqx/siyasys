"""Level 4: sending money over a network that loses messages.

Run it:  python 4_delivery.py
1,000 transfers of 1 coin each. The network loses 20% of the messages and 20% of the confirmations.
"""
import random


class Account:
    def __init__(self, remembers):
        self.balance, self.remembers, self.seen = 0, remembers, set()

    def receive(self, message):
        """In a real system, the note and the balance are saved in ONE transaction."""
        if self.remembers and message["id"] in self.seen:
            return
        self.seen.add(message["id"])
        self.balance += message["amount"]


class Network:
    def __init__(self, seed):
        self.dice, self.sent = random.Random(seed), 0

    def arrives(self):
        self.sent += 1
        return self.dice.random() >= 0.2


def transfer(network, account, message, tries):
    """Returns True if the sender knows that it worked."""
    for _ in range(tries):
        if network.arrives():
            account.receive(message)
            if network.arrives():  # the confirmation can get lost too
                return True
    return False


def run(name, tries, remembers):
    network, account = Network(seed=7), Account(remembers)
    unsure = sum(not transfer(network, account, {"id": n, "amount": 1}, tries) for n in range(1000))
    print(f"{name:34} balance {account.balance:5}   sender unsure about {unsure:3}   messages {network.sent}")


if __name__ == "__main__":
    print("It should be 1000.\n")
    run("send once", tries=1, remembers=False)
    run("send until confirmed", tries=50, remembers=False)
    run("until confirmed, with a memory", tries=50, remembers=True)
